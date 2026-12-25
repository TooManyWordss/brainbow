import { randomUUID, timingSafeEqual } from 'node:crypto';
import { Hono } from 'hono';
import { z } from 'zod';
import { pool, withTransaction } from '../db/pool.js';
import {
  GOLD_PACK_SKUS,
  PLUS_SKUS,
  type GoldPackSku,
  type PlusSku,
} from '../shared/catalog.js';
import { isProduction } from '../shared/env.js';
import { notifyOpsEvent } from '../shared/notify.js';
import { requireAuth } from './auth.js';
import { ensureMonthlyPlusFreezeRefill } from './bootstrap.js';

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const revenueCatEventSchema = z.object({
  api_version: z.string().optional(),
  event: z.object({
    type: z.string().min(1),
    id: z.string().min(1).optional(),
    app_user_id: z.string().optional(),
    product_id: z.string().optional(),
    transaction_id: z.string().min(1).optional(),
    original_transaction_id: z.string().min(1).optional(),
    store: z.string().optional(),
    expiration_at_ms: z.number().nullable().optional(),
    cancel_reason: z.string().nullable().optional(),
  }),
});

const testerPurchaseSchema = z.object({
  productId: z.enum([
    ...(Object.keys(GOLD_PACK_SKUS) as [GoldPackSku, ...GoldPackSku[]]),
    ...(Object.keys(PLUS_SKUS) as PlusSku[]),
    'end_plus',
  ]),
});

function verifyWebhookSecret(authHeader: string | undefined): boolean {
  const expectedSecret = process.env.REVENUECAT_WEBHOOK_SECRET?.trim();
  if (!expectedSecret) return false;
  if (!authHeader) return false;
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  const provided = match?.[1]?.trim();
  if (!provided) return false;

  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(expectedSecret, 'utf8');
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

function normalizeStore(raw?: string): 'apple' | 'google' | 'stripe' | 'promo' {
  const s = (raw ?? '').toUpperCase();
  if (s === 'APP_STORE' || s === 'MAC_APP_STORE' || s === 'APPLE') return 'apple';
  if (s === 'PLAY_STORE' || s === 'GOOGLE') return 'google';
  if (s === 'STRIPE') return 'stripe';
  return 'promo';
}

/** Google Play subscriptions arrive as "product:base-plan"; only the product matters here. */
function normalizeProductId(raw?: string): string {
  return (raw ?? '').trim().split(':')[0]!;
}

function isRefundCancelReason(reason?: string | null): boolean {
  const r = (reason ?? '').toUpperCase();
  return r === 'CUSTOMER_SUPPORT' || r === 'DEVELOPER_INITIATED';
}

export function createBillingRoutes(): Hono {
  const app = new Hono();

  // Lightweight authoritative entitlement refresh called immediately after StoreKit/Play checkout
  app.get('/v1/me/entitlements', requireAuth, async (c) => {
    const userId = c.get('userId');
    const [rowRes, invRes] = await Promise.all([
      pool.query<{
        coin_balance: number;
        streak_freezes: number;
        is_plus: boolean;
        plus_plan: 'monthly' | 'annual' | null;
        plus_expires_at: Date | null;
      }>(
        `SELECT u.coin_balance, u.streak_freezes, p.is_plus, p.plus_plan, p.plus_expires_at
         FROM users u
         JOIN profiles p ON p.user_id = u.id
         WHERE u.id = $1 AND u.deleted_at IS NULL`,
        [userId],
      ),
      pool.query<{ item_key: string }>(
        `SELECT item_key FROM user_inventory WHERE user_id = $1 ORDER BY item_key ASC`,
        [userId],
      ),
    ]);

    const row = rowRes.rows[0];
    if (!row) {
      return c.json({ error: 'not_found', message: 'User not found' }, 404);
    }

    const effectivePlus = Boolean(
      row.is_plus && (!row.plus_expires_at || row.plus_expires_at.getTime() > Date.now()),
    );

    return c.json({
      userId,
      coins: row.coin_balance,
      isPlus: effectivePlus,
      plusPlan: effectivePlus ? row.plus_plan : null,
      plusExpiresAt: row.plus_expires_at ? row.plus_expires_at.toISOString() : null,
      streakFreezes: row.streak_freezes,
      owned: invRes.rows.map((r) => r.item_key),
    });
  });

  // Demo purchases for tester accounts only (switched on per player in /admin), so buying can be tried
  // without a store. Developer machines may use it with any account. Everyone else is refused.
  app.post('/v1/me/tester/purchase', requireAuth, async (c) => {
    const userId = c.get('userId');
    const parsed = testerPurchaseSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) {
      return c.json({ error: 'validation_error', message: 'Unknown product' }, 400);
    }
    const { productId } = parsed.data;

    const outcome = await withTransaction(async (client) => {
      const res = await client.query<{ coin_balance: number; is_tester: boolean }>(
        `SELECT coin_balance, is_tester FROM users WHERE id = $1 AND deleted_at IS NULL FOR UPDATE`,
        [userId],
      );
      const user = res.rows[0];
      if (!user || (!user.is_tester && isProduction())) return null;

      if (productId === 'end_plus') {
        await client.query(
          `UPDATE profiles SET is_plus = false, plus_plan = NULL, plus_expires_at = NULL, updated_at = now()
           WHERE user_id = $1`,
          [userId],
        );
        return { coins: user.coin_balance, isPlus: false };
      }

      if (Object.prototype.hasOwnProperty.call(GOLD_PACK_SKUS, productId)) {
        const { gold } = GOLD_PACK_SKUS[productId as GoldPackSku];
        const coins = user.coin_balance + gold;
        await client.query(`UPDATE users SET coin_balance = $1, updated_at = now() WHERE id = $2`, [coins, userId]);
        await client.query(
          `INSERT INTO wallet_ledger (user_id, delta, balance_after, reason, ref_id, metadata)
           VALUES ($1, $2, $3, 'admin_adjust', $4, $5::jsonb)`,
          [userId, gold, coins, `tester:${randomUUID()}`, JSON.stringify({ tester: true, productId })],
        );
        return { coins };
      }

      const { plan } = PLUS_SKUS[productId as PlusSku];
      await client.query(
        `UPDATE profiles
         SET is_plus = true, plus_plan = $1, plus_expires_at = now() + make_interval(days => $2), updated_at = now()
         WHERE user_id = $3`,
        [plan, plan === 'annual' ? 366 : 32, userId],
      );
      await ensureMonthlyPlusFreezeRefill(client, userId, true, Date.now());
      return { coins: user.coin_balance, isPlus: true, plan };
    });

    if (!outcome) {
      return c.json({ error: 'not_a_tester', message: 'Demo purchases are for tester accounts only' }, 403);
    }
    return c.json({ ok: true, demo: true, ...outcome });
  });

  app.post('/v1/webhooks/revenuecat', async (c) => {
    if (!verifyWebhookSecret(c.req.header('Authorization'))) {
      return c.json({ error: 'unauthorized', message: 'Invalid webhook secret' }, 401);
    }

    let rawBody: unknown;
    try {
      rawBody = await c.req.json();
    } catch {
      return c.json({ error: 'invalid_json', message: 'Malformed JSON body' }, 400);
    }

    const parsed = revenueCatEventSchema.safeParse(rawBody);
    if (!parsed.success) {
      return c.json(
        { error: 'validation_error', message: parsed.error.issues[0]?.message ?? 'Invalid payload' },
        400,
      );
    }

    const ev = parsed.data.event;
    const eventType = ev.type.toUpperCase();

    // RevenueCat dashboard "Send Test Event" ping
    if (eventType === 'TEST') {
      return c.json({ ok: true, test: true });
    }

    const userId = ev.app_user_id?.trim() ?? '';
    const productId = normalizeProductId(ev.product_id);

    if (!userId || !UUID_RE.test(userId)) {
      return c.json({ error: 'invalid_user_id', message: 'app_user_id must be a valid UUID' }, 400);
    }
    if (!productId) {
      return c.json({ error: 'validation_error', message: 'product_id is required' }, 400);
    }

    const store = normalizeStore(ev.store);
    const storeTxId = ev.transaction_id || ev.id || `${eventType}:${userId}:${productId}`;

    const isGoldPack = Object.prototype.hasOwnProperty.call(GOLD_PACK_SKUS, productId);
    const isPlusSku = Object.prototype.hasOwnProperty.call(PLUS_SKUS, productId);

    if (!isGoldPack && !isPlusSku) {
      return c.json({ ok: true, ignored: true, reason: 'unknown_product_id' });
    }

    const outcome = await withTransaction(async (client) => {
      const userRes = await client.query<{ id: string; coin_balance: number }>(
        `SELECT id, coin_balance FROM users WHERE id = $1 AND deleted_at IS NULL FOR UPDATE`,
        [userId],
      );
      const user = userRes.rows[0];
      if (!user) {
        return { notFound: true as const };
      }

      if (isGoldPack) {
        const pack = GOLD_PACK_SKUS[productId as GoldPackSku];

        // Consumable refund / revocation handling
        const isConsumableRefund =
          eventType === 'REFUND' ||
          eventType === 'REVOKE' ||
          (eventType === 'CANCELLATION' && isRefundCancelReason(ev.cancel_reason));

        if (isConsumableRefund) {
          const refundTxId = `refund:${storeTxId}`;
          const existingRefund = await client.query<{ id: string }>(
            `SELECT id FROM iap_transactions WHERE store_tx_id = $1`,
            [refundTxId],
          );
          if (existingRefund.rowCount && existingRefund.rowCount > 0) {
            return { duplicate: true as const, goldRefunded: 0, balanceAfter: user.coin_balance };
          }

          await client.query(
            `INSERT INTO iap_transactions (
               user_id, store, store_tx_id, product_id, tx_type, status, raw_payload
             ) VALUES ($1, $2, $3, $4, 'consumable', 'refunded', $5::jsonb)
             ON CONFLICT (store_tx_id) DO NOTHING`,
            [userId, store, refundTxId, productId, JSON.stringify(rawBody)],
          );

          // Mark original transaction refunded if it exists
          await client.query(
            `UPDATE iap_transactions
             SET status = 'refunded', updated_at = now()
             WHERE store_tx_id = $1 AND user_id = $2`,
            [storeTxId, userId],
          );

          const deduct = Math.min(user.coin_balance, pack.gold);
          const newBalance = user.coin_balance - deduct;
          if (deduct > 0) {
            await client.query(
              `UPDATE users SET coin_balance = $1, updated_at = now() WHERE id = $2`,
              [newBalance, userId],
            );
            await client.query(
              `INSERT INTO wallet_ledger (user_id, delta, balance_after, reason, ref_id, metadata)
               VALUES ($1, $2, $3, 'refund', $4, $5::jsonb)
               ON CONFLICT (user_id, reason, ref_id) DO NOTHING`,
              [
                userId,
                -deduct,
                newBalance,
                refundTxId,
                JSON.stringify({ productId, store, originalTxId: storeTxId }),
              ],
            );
          }

          return {
            duplicate: false as const,
            refunded: true as const,
            goldRefunded: deduct,
            balanceAfter: newBalance,
          };
        }

        if (
          eventType !== 'NON_RENEWING_PURCHASE' &&
          eventType !== 'INITIAL_PURCHASE'
        ) {
          return { ignored: true as const, reason: `unhandled_consumable_event:${eventType}` };
        }

        const insertRes = await client.query<{ id: string }>(
          `INSERT INTO iap_transactions (
             user_id, store, store_tx_id, product_id, tx_type, status, raw_payload
           ) VALUES ($1, $2, $3, $4, 'consumable', 'completed', $5::jsonb)
           ON CONFLICT (store_tx_id) DO NOTHING
           RETURNING id`,
          [userId, store, storeTxId, productId, JSON.stringify(rawBody)],
        );

        if (insertRes.rowCount === 0) {
          return { duplicate: true as const, goldCredited: 0, balanceAfter: user.coin_balance };
        }

        const newBalance = user.coin_balance + pack.gold;
        await client.query(
          `UPDATE users SET coin_balance = $1, updated_at = now() WHERE id = $2`,
          [newBalance, userId],
        );
        await client.query(
          `INSERT INTO wallet_ledger (user_id, delta, balance_after, reason, ref_id, metadata)
           VALUES ($1, $2, $3, 'iap_pack', $4, $5::jsonb)
           ON CONFLICT (user_id, reason, ref_id) DO NOTHING`,
          [
            userId,
            pack.gold,
            newBalance,
            storeTxId,
            JSON.stringify({ productId, store }),
          ],
        );

        return {
          duplicate: false as const,
          goldCredited: pack.gold,
          balanceAfter: newBalance,
        };
      }

      // Subscription SKU (Brainbow Plus)
      const plusDef = PLUS_SKUS[productId as PlusSku];
      const now = new Date();
      let expiresAt: Date | null =
        typeof ev.expiration_at_ms === 'number' ? new Date(ev.expiration_at_ms) : null;

      let txStatus: 'active' | 'cancelled' | 'expired' | 'refunded' | 'billing_issue';
      let isPlusActive: boolean;

      switch (eventType) {
        case 'INITIAL_PURCHASE':
        case 'RENEWAL':
        case 'UNCANCELLATION':
        case 'PRODUCT_CHANGE': {
          txStatus = 'active';
          if (!expiresAt) {
            const days = plusDef.plan === 'annual' ? 366 : 32;
            expiresAt = new Date(now.getTime() + days * 86_400_000);
          }
          isPlusActive = expiresAt.getTime() > now.getTime();
          break;
        }
        case 'CANCELLATION': {
          if (isRefundCancelReason(ev.cancel_reason)) {
            txStatus = 'refunded';
            expiresAt = now;
            isPlusActive = false;
          } else {
            txStatus = 'cancelled';
            isPlusActive = expiresAt ? expiresAt.getTime() > now.getTime() : false;
          }
          break;
        }
        case 'REFUND':
        case 'REVOKE': {
          txStatus = 'refunded';
          expiresAt = now;
          isPlusActive = false;
          break;
        }
        case 'EXPIRATION': {
          txStatus = 'expired';
          if (!expiresAt) expiresAt = now;
          isPlusActive = false;
          break;
        }
        case 'BILLING_ISSUE': {
          txStatus = 'billing_issue';
          isPlusActive = expiresAt ? expiresAt.getTime() > now.getTime() : false;
          break;
        }
        default:
          return { ignored: true as const, reason: `unhandled_subscription_event:${eventType}` };
      }

      const existingTx = await client.query<{ status: string; expires_at: Date | null }>(
        `SELECT status, expires_at FROM iap_transactions WHERE store_tx_id = $1`,
        [storeTxId],
      );
      if (
        existingTx.rows[0] &&
        existingTx.rows[0].status === txStatus &&
        (existingTx.rows[0].expires_at?.getTime() ?? null) === (expiresAt?.getTime() ?? null)
      ) {
        return { duplicate: true as const, isPlus: isPlusActive, plan: plusDef.plan };
      }

      await client.query(
        `INSERT INTO iap_transactions (
           user_id, store, store_tx_id, product_id, tx_type, status, expires_at, raw_payload, updated_at
         ) VALUES ($1, $2, $3, $4, 'subscription', $5, $6, $7::jsonb, now())
         ON CONFLICT (store_tx_id) DO UPDATE SET
           status = EXCLUDED.status,
           expires_at = EXCLUDED.expires_at,
           raw_payload = EXCLUDED.raw_payload,
           updated_at = now()`,
        [userId, store, storeTxId, productId, txStatus, expiresAt, JSON.stringify(rawBody)],
      );

      await client.query(
        `UPDATE profiles
         SET is_plus = $1,
             plus_plan = $2,
             plus_expires_at = $3,
             updated_at = now()
         WHERE user_id = $4`,
        [isPlusActive, plusDef.plan, expiresAt, userId],
      );

      if (isPlusActive && (eventType === 'INITIAL_PURCHASE' || eventType === 'RENEWAL')) {
        await ensureMonthlyPlusFreezeRefill(client, userId, true, now.getTime());
      }

      return {
        duplicate: false as const,
        isPlus: isPlusActive,
        plan: plusDef.plan,
        status: txStatus,
        expiresAt: expiresAt?.toISOString() ?? null,
      };
    });

    if ('notFound' in outcome) {
      return c.json({ error: 'user_not_found', message: 'User not found' }, 404);
    }
    if ('ignored' in outcome) {
      return c.json({ ok: true, ignored: true, reason: outcome.reason });
    }

    if (!outcome.duplicate) {
      if ('goldCredited' in outcome && typeof outcome.goldCredited === 'number' && outcome.goldCredited > 0) {
        notifyOpsEvent('purchase', {
          userId,
          eventType,
          productId,
          store,
          goldCredited: outcome.goldCredited,
          kind: 'consumable',
        });
      } else if (
        'isPlus' in outcome &&
        outcome.isPlus &&
        (eventType === 'INITIAL_PURCHASE' || eventType === 'RENEWAL')
      ) {
        notifyOpsEvent('purchase', {
          userId,
          eventType,
          productId,
          store,
          plan: outcome.plan,
          kind: 'subscription',
        });
      }
    }

    return c.json({
      ok: true,
      userId,
      eventType,
      productId,
      ...outcome,
    });
  });

  return app;
}

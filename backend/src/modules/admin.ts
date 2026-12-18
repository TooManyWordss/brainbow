import { randomUUID, timingSafeEqual } from 'node:crypto';
import { Hono, type MiddlewareHandler } from 'hono';
import { z } from 'zod';
import { pool, withTransaction } from '../db/pool.js';
import { ensureMonthlyPlusFreezeRefill } from './bootstrap.js';

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function verifyAdminKey(
  provided: string | undefined,
): 'ok' | 'unconfigured' | 'unauthorized' {
  const expected = process.env.ADMIN_API_KEY?.trim();
  if (!expected) return 'unconfigured';
  if (!provided) return 'unauthorized';

  const a = Buffer.from(provided.trim(), 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return 'unauthorized';
  return timingSafeEqual(a, b) ? 'ok' : 'unauthorized';
}

export const requireAdminKey: MiddlewareHandler = async (c, next) => {
  const authState = verifyAdminKey(c.req.header('X-Admin-Key'));
  if (authState === 'unconfigured') {
    return c.json(
      { error: 'admin_not_configured', message: 'ADMIN_API_KEY is not configured' },
      503,
    );
  }
  if (authState === 'unauthorized') {
    return c.json(
      { error: 'unauthorized', message: 'Invalid or missing X-Admin-Key' },
      401,
    );
  }
  await next();
};

const adminGrantSchema = z
  .object({
    gold: z.number().int().min(1).max(100_000).optional(),
    plusDays: z.number().int().min(1).max(3660).optional(),
    plusPlan: z.enum(['monthly', 'annual']).optional(),
    streakFreezes: z.number().int().min(1).max(50).optional(),
    note: z.string().trim().min(1).max(200),
  })
  .refine(
    (v) => v.gold != null || v.plusDays != null || v.streakFreezes != null,
    { message: 'Provide at least one of gold, plusDays, or streakFreezes' },
  );

export function createAdminRoutes(): Hono {
  const app = new Hono();

  app.use('/v1/admin/*', requireAdminKey);

  // Founder KPI overview: users, DAU/WAU/MAU, top games, recent registrations & logins
  app.get('/v1/admin/overview', async (c) => {
    const [totalsRes, activityRes, topGamesRes, recentEventsRes] = await Promise.all([
      pool.query<{
        users: number;
        linked_users: number;
        plus_active: number;
        total_runs: string;
        total_points: string;
      }>(
        `SELECT
           (SELECT COUNT(*)::int FROM users WHERE deleted_at IS NULL) AS users,
           (SELECT COUNT(*)::int FROM users WHERE deleted_at IS NULL AND auth_provider <> 'anonymous') AS linked_users,
           (SELECT COUNT(*)::int
            FROM profiles p
            JOIN users u ON u.id = p.user_id
            WHERE u.deleted_at IS NULL
              AND p.is_plus = true
              AND (p.plus_expires_at IS NULL OR p.plus_expires_at > now())) AS plus_active,
           (SELECT COUNT(*)::text FROM puzzle_runs) AS total_runs,
           (SELECT COALESCE(SUM(p.total_points), 0)::text
            FROM profiles p
            JOIN users u ON u.id = p.user_id
            WHERE u.deleted_at IS NULL) AS total_points`,
      ),
      pool.query<{
        new_today: number;
        new_7d: number;
        dau: number;
        wau: number;
        mau: number;
      }>(
        `SELECT
           COUNT(*) FILTER (
             WHERE created_at >= date_trunc('day', now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC'
           )::int AS new_today,
           COUNT(*) FILTER (WHERE created_at >= now() - INTERVAL '7 days')::int AS new_7d,
           COUNT(*) FILTER (WHERE COALESCE(last_seen_at, updated_at) >= now() - INTERVAL '1 day')::int AS dau,
           COUNT(*) FILTER (WHERE COALESCE(last_seen_at, updated_at) >= now() - INTERVAL '7 days')::int AS wau,
           COUNT(*) FILTER (WHERE COALESCE(last_seen_at, updated_at) >= now() - INTERVAL '30 days')::int AS mau
         FROM users
         WHERE deleted_at IS NULL`,
      ),
      pool.query<{
        game_id: string;
        runs: number;
        avg_score: number;
      }>(
        `SELECT game_id,
                COUNT(*)::int AS runs,
                ROUND(AVG(score)::numeric, 1)::float8 AS avg_score
         FROM puzzle_runs
         GROUP BY game_id
         ORDER BY runs DESC, game_id ASC
         LIMIT 10`,
      ),
      pool.query<{
        id: string;
        user_id: string;
        event_type: string;
        platform: string;
        app_version: string | null;
        metadata: Record<string, unknown>;
        created_at: Date;
        display_name: string | null;
        country_flag: string | null;
      }>(
        `SELECT e.id,
                e.user_id,
                e.event_type,
                e.platform,
                e.app_version,
                e.metadata,
                e.created_at,
                p.display_name,
                p.country_flag
         FROM auth_events e
         LEFT JOIN profiles p ON p.user_id = e.user_id
         ORDER BY e.created_at DESC
         LIMIT 25`,
      ),
    ]);

    const t = totalsRes.rows[0];
    const a = activityRes.rows[0];

    return c.json({
      generatedAt: new Date().toISOString(),
      totals: {
        users: t?.users ?? 0,
        linkedUsers: t?.linked_users ?? 0,
        plusActive: t?.plus_active ?? 0,
        totalRuns: Number(t?.total_runs ?? 0),
        totalPoints: Number(t?.total_points ?? 0),
      },
      activity: {
        newToday: a?.new_today ?? 0,
        new7d: a?.new_7d ?? 0,
        dau: a?.dau ?? 0,
        wau: a?.wau ?? 0,
        mau: a?.mau ?? 0,
      },
      topGames: topGamesRes.rows.map((r) => ({
        gameId: r.game_id,
        runs: r.runs,
        avgScore: r.avg_score,
      })),
      recentAuthEvents: recentEventsRes.rows.map((r) => ({
        id: r.id,
        userId: r.user_id,
        eventType: r.event_type,
        platform: r.platform,
        appVersion: r.app_version,
        metadata: r.metadata,
        createdAt: r.created_at.toISOString(),
        displayName: r.display_name,
        countryFlag: r.country_flag,
      })),
    });
  });

  // Read-only player search for founder/support inspection
  app.get('/v1/admin/users', async (c) => {
    const search = (c.req.query('search') ?? '').trim();
    const rawLimit = Number(c.req.query('limit') ?? '50');
    const limit = Number.isFinite(rawLimit)
      ? Math.max(1, Math.min(100, Math.floor(rawLimit)))
      : 50;

    const params: unknown[] = [];
    let whereClause = 'WHERE u.deleted_at IS NULL';

    if (search) {
      if (UUID_RE.test(search)) {
        params.push(search);
        whereClause += ` AND u.id = $${params.length}::uuid`;
      } else {
        params.push(`%${search}%`);
        whereClause += ` AND (p.display_name ILIKE $${params.length} OR u.email ILIKE $${params.length})`;
      }
    }

    params.push(limit);

    const res = await pool.query<{
      id: string;
      auth_provider: string;
      email: string | null;
      platform: string;
      app_version: string | null;
      timezone: string;
      coin_balance: number;
      streak_freezes: number;
      created_at: Date;
      last_login_at: Date | null;
      last_seen_at: Date | null;
      display_name: string;
      country_flag: string;
      mind_score: number;
      total_points: string;
      total_solved: number;
      streak_current: number;
      is_plus: boolean;
      plus_plan: string | null;
      plus_expires_at: Date | null;
    }>(
      `SELECT u.id, u.auth_provider, u.email, u.platform, u.app_version, u.timezone,
              u.coin_balance, u.streak_freezes, u.created_at, u.last_login_at, u.last_seen_at,
              p.display_name, p.country_flag, p.mind_score, p.total_points::text,
              p.total_solved, p.streak_current, p.is_plus, p.plus_plan, p.plus_expires_at
       FROM users u
       JOIN profiles p ON p.user_id = u.id
       ${whereClause}
       ORDER BY u.created_at DESC
       LIMIT $${params.length}`,
      params,
    );

    return c.json({
      count: res.rows.length,
      users: res.rows.map((r) => ({
        userId: r.id,
        authProvider: r.auth_provider,
        email: r.email,
        platform: r.platform,
        appVersion: r.app_version,
        timezone: r.timezone,
        coins: r.coin_balance,
        streakFreezes: r.streak_freezes,
        displayName: r.display_name,
        countryFlag: r.country_flag,
        mindScore: r.mind_score,
        totalPoints: Number(r.total_points),
        totalSolved: r.total_solved,
        streakCurrent: r.streak_current,
        isPlus: r.is_plus,
        plusPlan: r.plus_plan,
        plusExpiresAt: r.plus_expires_at?.toISOString() ?? null,
        createdAt: r.created_at.toISOString(),
        lastLoginAt: r.last_login_at?.toISOString() ?? null,
        lastSeenAt: r.last_seen_at?.toISOString() ?? null,
      })),
    });
  });

  // IAP & subscription summary
  app.get('/v1/admin/revenue', async (c) => {
    const [byProductRes, recentTxRes] = await Promise.all([
      pool.query<{
        store: string;
        product_id: string;
        tx_type: string;
        status: string;
        tx_count: number;
      }>(
        `SELECT store, product_id, tx_type, status, COUNT(*)::int AS tx_count
         FROM iap_transactions
         GROUP BY store, product_id, tx_type, status
         ORDER BY tx_count DESC, product_id ASC`,
      ),
      pool.query<{
        id: string;
        user_id: string;
        store: string;
        store_tx_id: string;
        product_id: string;
        tx_type: string;
        status: string;
        expires_at: Date | null;
        created_at: Date;
        display_name: string | null;
      }>(
        `SELECT t.id, t.user_id, t.store, t.store_tx_id, t.product_id,
                t.tx_type, t.status, t.expires_at, t.created_at, p.display_name
         FROM iap_transactions t
         LEFT JOIN profiles p ON p.user_id = t.user_id
         ORDER BY t.created_at DESC
         LIMIT 30`,
      ),
    ]);

    return c.json({
      generatedAt: new Date().toISOString(),
      breakdown: byProductRes.rows.map((r) => ({
        store: r.store,
        productId: r.product_id,
        txType: r.tx_type,
        status: r.status,
        count: r.tx_count,
      })),
      recentTransactions: recentTxRes.rows.map((r) => ({
        id: r.id,
        userId: r.user_id,
        displayName: r.display_name,
        store: r.store,
        storeTxId: r.store_tx_id,
        productId: r.product_id,
        txType: r.tx_type,
        status: r.status,
        expiresAt: r.expires_at?.toISOString() ?? null,
        createdAt: r.created_at.toISOString(),
      })),
    });
  });

  // Customer support grant tool (gold compensation, promo Plus, or streak freezes)
  app.post('/v1/admin/users/:userId/grant', async (c) => {
    const userId = c.req.param('userId').trim();
    if (!UUID_RE.test(userId)) {
      return c.json({ error: 'invalid_user_id', message: 'userId must be a valid UUID' }, 400);
    }

    let rawBody: unknown;
    try {
      rawBody = await c.req.json();
    } catch {
      return c.json({ error: 'invalid_json', message: 'Malformed JSON body' }, 400);
    }

    const parsed = adminGrantSchema.safeParse(rawBody);
    if (!parsed.success) {
      return c.json(
        { error: 'validation_error', message: parsed.error.issues[0]?.message ?? 'Invalid grant' },
        400,
      );
    }

    const { gold, plusDays, plusPlan, streakFreezes, note } = parsed.data;
    const grantRef = `admin_grant:${randomUUID()}`;

    const outcome = await withTransaction(async (client) => {
      const uRes = await client.query<{ coin_balance: number; streak_freezes: number }>(
        `SELECT coin_balance, streak_freezes FROM users WHERE id = $1 AND deleted_at IS NULL FOR UPDATE`,
        [userId],
      );
      const user = uRes.rows[0];
      if (!user) return null;

      let newCoins = user.coin_balance;
      let newFreezes = user.streak_freezes;

      if (gold) {
        newCoins += gold;
        await client.query(
          `UPDATE users SET coin_balance = $1, updated_at = now() WHERE id = $2`,
          [newCoins, userId],
        );
        await client.query(
          `INSERT INTO wallet_ledger (user_id, delta, balance_after, reason, ref_id, metadata)
           VALUES ($1, $2, $3, 'admin_adjust', $4, $5::jsonb)`,
          [userId, gold, newCoins, grantRef, JSON.stringify({ note })],
        );
      }

      if (streakFreezes) {
        newFreezes += streakFreezes;
        await client.query(
          `UPDATE users SET streak_freezes = $1, updated_at = now() WHERE id = $2`,
          [newFreezes, userId],
        );
      }

      let plusExpiresAt: Date | null = null;
      if (plusDays) {
        const plan = plusPlan ?? (plusDays >= 300 ? 'annual' : 'monthly');
        plusExpiresAt = new Date(Date.now() + plusDays * 86_400_000);
        await client.query(
          `UPDATE profiles
           SET is_plus = true,
               plus_plan = $1,
               plus_expires_at = GREATEST(COALESCE(plus_expires_at, now()), $2::timestamptz),
               updated_at = now()
           WHERE user_id = $3`,
          [plan, plusExpiresAt, userId],
        );
        await client.query(
          `INSERT INTO iap_transactions (
             user_id, store, store_tx_id, product_id, tx_type, status, expires_at, raw_payload
           ) VALUES ($1, 'promo', $2, $3, 'subscription', 'active', $4, $5::jsonb)`,
          [
            userId,
            grantRef,
            plan === 'annual' ? 'brainbow_plus_annual' : 'brainbow_plus_monthly',
            plusExpiresAt,
            JSON.stringify({ note, plusDays }),
          ],
        );
        await ensureMonthlyPlusFreezeRefill(client, userId, true, Date.now());
        const freezeRow = await client.query<{ streak_freezes: number }>(
          `SELECT streak_freezes FROM users WHERE id = $1`,
          [userId],
        );
        newFreezes = freezeRow.rows[0]?.streak_freezes ?? newFreezes;
      }

      return {
        userId,
        coins: newCoins,
        streakFreezes: newFreezes,
        plusExpiresAt: plusExpiresAt?.toISOString() ?? null,
        grantRef,
      };
    });

    if (!outcome) {
      return c.json({ error: 'not_found', message: 'User not found' }, 404);
    }

    return c.json({ ok: true, ...outcome });
  });

  return app;
}

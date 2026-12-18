import { Hono, type Context, type MiddlewareHandler } from 'hono';
import { SignJWT, createRemoteJWKSet, jwtVerify } from 'jose';
import type { Pool, PoolClient } from 'pg';
import { z } from 'zod';
import { pool, withTransaction } from '../db/pool.js';
import { FLAGS, STARTER_GOLD } from '../shared/catalog.js';
import { getJwtSecret, isProduction } from '../shared/env.js';
import { notifyOpsEvent } from '../shared/notify.js';

export type ClientPlatform = 'ios' | 'android' | 'web';

export type AuthEventType =
  | 'register_anon'
  | 'link_apple'
  | 'link_google'
  | 'login'
  | 'bootstrap'
  | 'delete_account';

export function normalizePlatform(raw: unknown): ClientPlatform {
  if (typeof raw !== 'string') return 'web';
  const cleaned = raw.trim().toLowerCase();
  if (cleaned === 'ios' || cleaned === 'android' || cleaned === 'web') {
    return cleaned;
  }
  return 'web';
}

export function normalizeAppVersion(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.replace(/[\u0000-\u001F\u007F]/g, '').trim();
  if (!cleaned) return null;
  return cleaned.slice(0, 32);
}

export function extractClientMeta(
  c: Context,
  body?: { platform?: unknown; appVersion?: unknown },
): {
  platform: ClientPlatform;
  hasExplicitPlatform: boolean;
  appVersion: string | null;
} {
  const headerPlatform = c.req.header('X-Brainbow-Platform');
  const rawPlatform = headerPlatform && headerPlatform.trim() ? headerPlatform : body?.platform;
  const hasExplicitPlatform = typeof rawPlatform === 'string' && rawPlatform.trim().length > 0;
  const platform = normalizePlatform(rawPlatform);

  const headerVersion = c.req.header('X-Brainbow-Version');
  const rawVersion = headerVersion && headerVersion.trim() ? headerVersion : body?.appVersion;
  const appVersion = normalizeAppVersion(rawVersion);

  return { platform, hasExplicitPlatform, appVersion };
}

export async function recordAuthEvent(
  db: Pool | PoolClient,
  params: {
    userId: string;
    eventType: AuthEventType;
    platform?: ClientPlatform;
    appVersion?: string | null;
    metadata?: Record<string, unknown>;
  },
): Promise<void> {
  await db.query(
    `INSERT INTO auth_events (user_id, event_type, platform, app_version, metadata)
     VALUES ($1, $2, $3, $4, $5::jsonb)`,
    [
      params.userId,
      params.eventType,
      params.platform ?? 'web',
      params.appVersion ?? null,
      JSON.stringify(params.metadata ?? {}),
    ],
  );
}

export type AppVariables = {
  userId: string;
};

export type OptionalAuthVariables = {
  userId?: string;
};

const JWT_ISSUER = 'brainbow-api';
const JWT_EXPIRES_IN = '90d';

const APPLE_JWKS = createRemoteJWKSet(new URL('https://appleid.apple.com/auth/keys'));
const GOOGLE_JWKS = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));

function parseCsvEnv(...names: string[]): string[] {
  const out: string[] = [];
  for (const name of names) {
    const val = process.env[name];
    if (!val) continue;
    for (const part of val.split(',')) {
      const trimmed = part.trim();
      if (trimmed && !out.includes(trimmed)) out.push(trimmed);
    }
  }
  return out;
}

function getJwtSecretBytes(): Uint8Array {
  return new TextEncoder().encode(getJwtSecret());
}

export async function signAuthToken(userId: string, provider: string): Promise<string> {
  return new SignJWT({ provider })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuer(JWT_ISSUER)
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(JWT_EXPIRES_IN)
    .sign(getJwtSecretBytes());
}

export async function verifyAuthToken(
  token: string,
): Promise<{ userId: string; provider: string } | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecretBytes(), {
      issuer: JWT_ISSUER,
      algorithms: ['HS256'],
    });
    if (typeof payload.sub !== 'string' || !payload.sub) return null;
    const provider = typeof payload.provider === 'string' ? payload.provider : 'anonymous';
    return { userId: payload.sub, provider };
  } catch {
    return null;
  }
}

function extractBearer(authHeader: string | undefined): string | null {
  if (!authHeader) return null;
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  return match?.[1]?.trim() || null;
}

export const requireAuth: MiddlewareHandler<{ Variables: AppVariables }> = async (c, next) => {
  const token = extractBearer(c.req.header('Authorization'));
  if (!token) {
    return c.json({ error: 'unauthorized', message: 'Missing bearer token' }, 401);
  }
  const verified = await verifyAuthToken(token);
  if (!verified) {
    return c.json({ error: 'unauthorized', message: 'Invalid or expired token' }, 401);
  }

  const res = await pool.query<{ id: string }>(
    `SELECT id FROM users WHERE id = $1 AND deleted_at IS NULL`,
    [verified.userId],
  );
  if (res.rowCount === 0) {
    return c.json({ error: 'unauthorized', message: 'Account not found' }, 401);
  }

  c.set('userId', verified.userId);
  await next();
};

export const optionalAuth: MiddlewareHandler<{ Variables: OptionalAuthVariables }> = async (
  c,
  next,
) => {
  const authHeader = c.req.header('Authorization');
  if (authHeader) {
    const token = extractBearer(authHeader);
    if (!token) {
      return c.json({ error: 'unauthorized', message: 'Malformed Authorization header' }, 401);
    }
    const verified = await verifyAuthToken(token);
    if (!verified) {
      return c.json({ error: 'unauthorized', message: 'Invalid or expired token' }, 401);
    }
    const res = await pool.query<{ id: string }>(
      `SELECT id FROM users WHERE id = $1 AND deleted_at IS NULL`,
      [verified.userId],
    );
    if (res.rowCount === 0) {
      return c.json({ error: 'unauthorized', message: 'Account not found' }, 401);
    }
    c.set('userId', verified.userId);
  }
  await next();
};

const anonymousBodySchema = z
  .object({
    timezone: z.string().trim().min(1).max(64).optional(),
    displayName: z.string().trim().min(1).max(16).optional(),
    countryFlag: z.string().trim().min(1).max(12).optional(),
    platform: z.string().trim().max(16).optional(),
    appVersion: z.string().trim().max(32).optional(),
  })
  .optional();

const linkBodySchema = z.object({
  provider: z.enum(['apple', 'google']),
  providerSub: z.string().trim().min(1).max(255).optional(),
  identityToken: z.string().min(1).max(8192).optional(),
  email: z.string().trim().email().max(255).optional(),
  platform: z.string().trim().max(16).optional(),
  appVersion: z.string().trim().max(32).optional(),
});

const signInBodySchema = z.object({
  provider: z.enum(['apple', 'google']),
  providerSub: z.string().trim().min(1).max(255).optional(),
  identityToken: z.string().min(1).max(8192).optional(),
  email: z.string().trim().email().max(255).optional(),
  timezone: z.string().trim().min(1).max(64).optional(),
  displayName: z.string().trim().min(1).max(16).optional(),
  countryFlag: z.string().trim().min(1).max(12).optional(),
  platform: z.string().trim().max(16).optional(),
  appVersion: z.string().trim().max(32).optional(),
});

export async function verifyProviderAssertion(params: {
  provider: 'apple' | 'google';
  providerSub?: string;
  identityToken?: string;
}): Promise<{ ok: boolean; sub: string; email?: string; reason?: string }> {
  // Real cryptographic JWKS verification whenever identityToken is supplied (or always in production)
  if (params.identityToken) {
    try {
      if (params.provider === 'apple') {
        const audiences = parseCsvEnv('APPLE_CLIENT_IDS', 'APPLE_CLIENT_ID');
        const expectedAud = audiences.length > 0 ? audiences : ['com.brainbow.app'];
        const { payload } = await jwtVerify(params.identityToken, APPLE_JWKS, {
          issuer: 'https://appleid.apple.com',
          audience: expectedAud,
        });
        const sub = typeof payload.sub === 'string' ? payload.sub.trim() : '';
        if (!sub) return { ok: false, sub: '', reason: 'Apple token missing subject' };
        if (params.providerSub && params.providerSub !== sub) {
          return { ok: false, sub: '', reason: 'Apple token subject mismatch' };
        }
        const email = typeof payload.email === 'string' ? payload.email : undefined;
        return { ok: true, sub, email };
      }

      const googleAudiences = parseCsvEnv('GOOGLE_CLIENT_IDS', 'GOOGLE_CLIENT_ID');
      if (googleAudiences.length === 0) {
        return {
          ok: false,
          sub: '',
          reason: 'GOOGLE_CLIENT_IDS is not configured on the server',
        };
      }
      const { payload } = await jwtVerify(params.identityToken, GOOGLE_JWKS, {
        issuer: ['https://accounts.google.com', 'accounts.google.com'],
        audience: googleAudiences,
      });
      const sub = typeof payload.sub === 'string' ? payload.sub.trim() : '';
      if (!sub) return { ok: false, sub: '', reason: 'Google token missing subject' };
      if (params.providerSub && params.providerSub !== sub) {
        return { ok: false, sub: '', reason: 'Google token subject mismatch' };
      }
      const email =
        typeof payload.email === 'string' && payload.email_verified !== false
          ? payload.email
          : undefined;
      return { ok: true, sub, email };
    } catch {
      return {
        ok: false,
        sub: '',
        reason: `Invalid or expired ${params.provider} identity token`,
      };
    }
  }

  // Dev-only bypass when NODE_ENV !== 'production' and no identityToken was supplied
  if (!isProduction() && params.providerSub) {
    return { ok: true, sub: params.providerSub };
  }

  return {
    ok: false,
    sub: '',
    reason: 'identityToken is required in production',
  };
}

export function createAuthRoutes(): Hono {
  const app = new Hono();

  app.post('/v1/auth/anonymous', async (c) => {
    let rawBody: unknown = undefined;
    try {
      const text = await c.req.text();
      if (text.trim().length > 0) {
        rawBody = JSON.parse(text);
      }
    } catch {
      return c.json({ error: 'invalid_json', message: 'Malformed JSON body' }, 400);
    }

    const parsed = anonymousBodySchema.safeParse(rawBody);
    if (!parsed.success) {
      return c.json(
        { error: 'validation_error', message: parsed.error.issues[0]?.message ?? 'Invalid input' },
        400,
      );
    }

    const timezone = parsed.data?.timezone || 'UTC';
    const displayName = (parsed.data?.displayName || 'Player').slice(0, 16);
    const rawFlag = parsed.data?.countryFlag || '🌐';
    const countryFlag = FLAGS.has(rawFlag) ? rawFlag : '🌐';
    const { platform, appVersion } = extractClientMeta(c, parsed.data);

    const userId = await withTransaction(async (client) => {
      const uRes = await client.query<{ id: string }>(
        `INSERT INTO users (
           auth_provider, timezone, coin_balance,
           platform, app_version, last_login_at, last_seen_at, streak_freezes
         )
         VALUES ('anonymous', $1, $2, $3, $4, now(), now(), 1)
         RETURNING id`,
        [timezone, STARTER_GOLD, platform, appVersion],
      );
      const id = uRes.rows[0]!.id;

      await client.query(
        `INSERT INTO profiles (user_id, display_name, country_flag)
         VALUES ($1, $2, $3)`,
        [id, displayName, countryFlag],
      );

      await client.query(
        `INSERT INTO wallet_ledger (user_id, delta, balance_after, reason, ref_id, metadata)
         VALUES ($1, $2, $2, 'starter_grant', 'starter_grant', '{}'::jsonb)`,
        [id, STARTER_GOLD],
      );

      await client.query(
        `INSERT INTO user_inventory (user_id, item_key, acquired_via, price_paid)
         VALUES ($1, 'bg:0', 'starter', 0)`,
        [id],
      );

      await recordAuthEvent(client, {
        userId: id,
        eventType: 'register_anon',
        platform,
        appVersion,
        metadata: { timezone, countryFlag },
      });

      return id;
    });

    notifyOpsEvent('register_anon', {
      userId,
      displayName,
      countryFlag,
      platform,
      appVersion,
    });

    const token = await signAuthToken(userId, 'anonymous');
    return c.json({ token, userId }, 201);
  });

  app.post('/v1/auth/link', requireAuth, async (c) => {
    const currentUserId = c.get('userId');
    let rawBody: unknown;
    try {
      rawBody = await c.req.json();
    } catch {
      return c.json({ error: 'invalid_json', message: 'Malformed JSON body' }, 400);
    }

    const parsed = linkBodySchema.safeParse(rawBody);
    if (!parsed.success) {
      return c.json(
        { error: 'validation_error', message: parsed.error.issues[0]?.message ?? 'Invalid input' },
        400,
      );
    }

    const { provider, providerSub, identityToken, email: bodyEmail } = parsed.data;
    const { platform, hasExplicitPlatform, appVersion } = extractClientMeta(c, parsed.data);
    const assertion = await verifyProviderAssertion({ provider, providerSub, identityToken });
    if (!assertion.ok) {
      return c.json(
        { error: 'provider_verification_failed', message: assertion.reason ?? 'Invalid token' },
        401,
      );
    }
    const email = assertion.email ?? bodyEmail;

    const linkEventType: AuthEventType = provider === 'apple' ? 'link_apple' : 'link_google';

    const { targetUserId, resolvedPlatform, resolvedVersion } = await withTransaction(
      async (client) => {
        const existingRes = await client.query<{ id: string }>(
          `SELECT id FROM users
           WHERE auth_provider = $1 AND provider_sub = $2 AND deleted_at IS NULL
           FOR UPDATE`,
          [provider, assertion.sub],
        );

        const existing = existingRes.rows[0];
        let resolvedId: string;
        let mergedFromUserId: string | undefined;

        if (existing) {
          if (existing.id === currentUserId) {
            resolvedId = currentUserId;
          } else {
            // Another account already owns this providerSub: merge any non-duplicate inventory
            // from an anonymous shell and switch cleanly to the linked account.
            const currentRes = await client.query<{ auth_provider: string }>(
              `SELECT auth_provider FROM users WHERE id = $1 FOR UPDATE`,
              [currentUserId],
            );
            if (currentRes.rows[0]?.auth_provider === 'anonymous') {
              await client.query(
                `INSERT INTO user_inventory (user_id, item_key, acquired_via, price_paid)
                 SELECT $1, item_key, acquired_via, price_paid
                 FROM user_inventory
                 WHERE user_id = $2
                 ON CONFLICT (user_id, item_key) DO NOTHING`,
                [existing.id, currentUserId],
              );

              const profRes = await client.query<{ total_solved: number }>(
                `SELECT total_solved FROM profiles WHERE user_id = $1`,
                [currentUserId],
              );
              if ((profRes.rows[0]?.total_solved ?? 0) === 0) {
                await client.query(`DELETE FROM users WHERE id = $1`, [currentUserId]);
              }
              mergedFromUserId = currentUserId;
            }
            resolvedId = existing.id;
          }

          const updated = await client.query<{
            platform: ClientPlatform;
            app_version: string | null;
          }>(
            `UPDATE users
             SET email = COALESCE($1, email),
                 platform = COALESCE($2, platform),
                 app_version = COALESCE($3, app_version),
                 last_login_at = now(),
                 last_seen_at = now(),
                 updated_at = now()
             WHERE id = $4
             RETURNING platform, app_version`,
            [email ?? null, hasExplicitPlatform ? platform : null, appVersion, resolvedId],
          );
          const finalPlatform = updated.rows[0]?.platform ?? platform;
          const finalVersion = updated.rows[0]?.app_version ?? appVersion;

          await recordAuthEvent(client, {
            userId: resolvedId,
            eventType: linkEventType,
            platform: finalPlatform,
            appVersion: finalVersion,
            metadata: {
              provider,
              hasEmail: Boolean(email),
              ...(mergedFromUserId ? { mergedFromUserId } : {}),
            },
          });

          return {
            targetUserId: resolvedId,
            resolvedPlatform: finalPlatform,
            resolvedVersion: finalVersion,
          };
        }

        const updated = await client.query<{
          platform: ClientPlatform;
          app_version: string | null;
        }>(
          `UPDATE users
           SET auth_provider = $1,
               provider_sub = $2,
               email = COALESCE($3, email),
               platform = COALESCE($4, platform),
               app_version = COALESCE($5, app_version),
               last_login_at = now(),
               last_seen_at = now(),
               updated_at = now()
           WHERE id = $6
           RETURNING platform, app_version`,
          [
            provider,
            assertion.sub,
            email ?? null,
            hasExplicitPlatform ? platform : null,
            appVersion,
            currentUserId,
          ],
        );
        const finalPlatform = updated.rows[0]?.platform ?? platform;
        const finalVersion = updated.rows[0]?.app_version ?? appVersion;

        await recordAuthEvent(client, {
          userId: currentUserId,
          eventType: linkEventType,
          platform: finalPlatform,
          appVersion: finalVersion,
          metadata: { provider, hasEmail: Boolean(email) },
        });

        return {
          targetUserId: currentUserId,
          resolvedPlatform: finalPlatform,
          resolvedVersion: finalVersion,
        };
      },
    );

    notifyOpsEvent('account_linked', {
      userId: targetUserId,
      provider,
      platform: resolvedPlatform,
      appVersion: resolvedVersion,
    });

    const token = await signAuthToken(targetUserId, provider);
    return c.json({ token, userId: targetUserId, provider });
  });

  // Returning player sign-in on a new device or fresh install (Apple / Google)
  app.post('/v1/auth/signin', async (c) => {
    let rawBody: unknown;
    try {
      rawBody = await c.req.json();
    } catch {
      return c.json({ error: 'invalid_json', message: 'Malformed JSON body' }, 400);
    }

    const parsed = signInBodySchema.safeParse(rawBody);
    if (!parsed.success) {
      return c.json(
        { error: 'validation_error', message: parsed.error.issues[0]?.message ?? 'Invalid input' },
        400,
      );
    }

    const { provider, providerSub, identityToken, email: bodyEmail } = parsed.data;
    const { platform, appVersion } = extractClientMeta(c, parsed.data);
    const assertion = await verifyProviderAssertion({ provider, providerSub, identityToken });
    if (!assertion.ok) {
      return c.json(
        { error: 'provider_verification_failed', message: assertion.reason ?? 'Invalid token' },
        401,
      );
    }

    const verifiedEmail = assertion.email ?? bodyEmail ?? null;
    const timezone = parsed.data.timezone || 'UTC';
    const displayName = (parsed.data.displayName || 'Player').slice(0, 16);
    const rawFlag = parsed.data.countryFlag || '🌐';
    const countryFlag = FLAGS.has(rawFlag) ? rawFlag : '🌐';

    const result = await withTransaction(async (client) => {
      const existingRes = await client.query<{ id: string }>(
        `SELECT id FROM users
         WHERE auth_provider = $1 AND provider_sub = $2 AND deleted_at IS NULL
         FOR UPDATE`,
        [provider, assertion.sub],
      );

      const existing = existingRes.rows[0];
      if (existing) {
        await client.query(
          `UPDATE users
           SET email = COALESCE($1, email),
               platform = $2,
               app_version = COALESCE($3, app_version),
               last_login_at = now(),
               last_seen_at = now(),
               updated_at = now()
           WHERE id = $4`,
          [verifiedEmail, platform, appVersion, existing.id],
        );

        await recordAuthEvent(client, {
          userId: existing.id,
          eventType: 'login',
          platform,
          appVersion,
          metadata: { provider },
        });

        return { userId: existing.id, isNewUser: false };
      }

      const uRes = await client.query<{ id: string }>(
        `INSERT INTO users (
           auth_provider, provider_sub, email, timezone, coin_balance,
           platform, app_version, last_login_at, last_seen_at, streak_freezes
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, now(), now(), 1)
         RETURNING id`,
        [provider, assertion.sub, verifiedEmail, timezone, STARTER_GOLD, platform, appVersion],
      );
      const id = uRes.rows[0]!.id;

      await client.query(
        `INSERT INTO profiles (user_id, display_name, country_flag)
         VALUES ($1, $2, $3)`,
        [id, displayName, countryFlag],
      );

      await client.query(
        `INSERT INTO wallet_ledger (user_id, delta, balance_after, reason, ref_id, metadata)
         VALUES ($1, $2, $2, 'starter_grant', 'starter_grant', '{}'::jsonb)`,
        [id, STARTER_GOLD],
      );

      await client.query(
        `INSERT INTO user_inventory (user_id, item_key, acquired_via, price_paid)
         VALUES ($1, 'bg:0', 'starter', 0)`,
        [id],
      );

      await recordAuthEvent(client, {
        userId: id,
        eventType: provider === 'apple' ? 'link_apple' : 'link_google',
        platform,
        appVersion,
        metadata: { provider, via: 'signin_register' },
      });

      return { userId: id, isNewUser: true };
    });

    if (result.isNewUser) {
      notifyOpsEvent('account_linked', {
        userId: result.userId,
        provider,
        platform,
        appVersion,
        isNewUser: true,
      });
    }

    const token = await signAuthToken(result.userId, provider);
    return c.json(
      {
        token,
        userId: result.userId,
        provider,
        isNewUser: result.isNewUser,
      },
      result.isNewUser ? 201 : 200,
    );
  });

  // Session token refresh for active mobile installs (prevents unexpected 90-day logouts)
  app.post('/v1/auth/refresh', requireAuth, async (c) => {
    const userId = c.get('userId');
    const { platform, hasExplicitPlatform, appVersion } = extractClientMeta(c);

    const res = await pool.query<{ auth_provider: string }>(
      `UPDATE users
       SET last_seen_at = now(),
           platform = COALESCE($1, platform),
           app_version = COALESCE($2, app_version)
       WHERE id = $3 AND deleted_at IS NULL
       RETURNING auth_provider`,
      [hasExplicitPlatform ? platform : null, appVersion, userId],
    );

    const provider = res.rows[0]?.auth_provider ?? 'anonymous';
    const token = await signAuthToken(userId, provider);
    return c.json({ token, userId, provider });
  });

  app.delete('/v1/me', requireAuth, async (c) => {
    const userId = c.get('userId');
    const { platform, appVersion } = extractClientMeta(c);
    await withTransaction(async (client) => {
      await recordAuthEvent(client, {
        userId,
        eventType: 'delete_account',
        platform,
        appVersion,
      });
      // ON DELETE CASCADE cleanly purges auth_events, streak_freeze_uses, runs, ledger, etc.
      await client.query(`DELETE FROM users WHERE id = $1`, [userId]);
    });
    return c.json({ ok: true });
  });

  return app;
}

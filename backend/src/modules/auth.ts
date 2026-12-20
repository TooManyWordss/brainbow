import {
  randomBytes,
  scrypt as scryptCallback,
  timingSafeEqual,
  type ScryptOptions,
} from 'node:crypto';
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
  | 'register_email'
  | 'link_email'
  | 'link_apple'
  | 'link_google'
  | 'login'
  | 'bootstrap'
  | 'delete_account';

const SCRYPT_KEYLEN = 64;
const SCRYPT_OPTIONS: ScryptOptions = { N: 16384, r: 8, p: 1 };
const DUMMY_SCRYPT_SALT = '00000000000000000000000000000000';

function scryptAsync(password: string, salt: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scryptCallback(password, salt, SCRYPT_KEYLEN, SCRYPT_OPTIONS, (err, derivedKey) => {
      if (err) reject(err);
      else resolve(derivedKey);
    });
  });
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString('hex');
  const derivedKey = await scryptAsync(password, salt);
  return `scrypt$${salt}$${derivedKey.toString('hex')}`;
}

export async function verifyPassword(
  password: string,
  storedHash: string | null | undefined,
): Promise<boolean> {
  if (!storedHash) {
    await scryptAsync(password, DUMMY_SCRYPT_SALT);
    return false;
  }
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt' || !parts[1] || !parts[2]) {
    await scryptAsync(password, DUMMY_SCRYPT_SALT);
    return false;
  }
  const [, salt, storedHex] = parts;
  if (!/^[0-9a-f]+$/i.test(storedHex) || storedHex.length !== SCRYPT_KEYLEN * 2) {
    await scryptAsync(password, DUMMY_SCRYPT_SALT);
    return false;
  }
  const storedBuf = Buffer.from(storedHex, 'hex');
  const derivedBuf = await scryptAsync(password, salt);
  if (storedBuf.length !== derivedBuf.length) {
    return false;
  }
  return timingSafeEqual(derivedBuf, storedBuf);
}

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

const emailSignUpSchema = z.object({
  email: z.string().trim().email().max(255),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  displayName: z.string().trim().min(1).max(16).optional(),
  countryFlag: z.string().trim().min(1).max(12).optional(),
  timezone: z.string().trim().min(1).max(64).optional(),
  platform: z.string().trim().max(16).optional(),
  appVersion: z.string().trim().max(32).optional(),
});

const emailLoginSchema = z.object({
  email: z.string().trim().email().max(255),
  password: z.string().min(1).max(128),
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

  // Email + password sign-up (upgrades an existing anonymous session in place when present)
  app.post('/v1/auth/signup', optionalAuth, async (c) => {
    let rawBody: unknown;
    try {
      rawBody = await c.req.json();
    } catch {
      return c.json({ error: 'invalid_json', message: 'Malformed JSON body' }, 400);
    }

    const parsed = emailSignUpSchema.safeParse(rawBody);
    if (!parsed.success) {
      return c.json(
        { error: 'validation_error', message: parsed.error.issues[0]?.message ?? 'Invalid input' },
        400,
      );
    }

    const email = parsed.data.email.toLowerCase();
    const { platform, appVersion } = extractClientMeta(c, parsed.data);
    const currentUserId = c.get('userId');
    const requestedDisplayName = parsed.data.displayName
      ? parsed.data.displayName.slice(0, 16)
      : undefined;
    const requestedFlag =
      parsed.data.countryFlag && FLAGS.has(parsed.data.countryFlag)
        ? parsed.data.countryFlag
        : undefined;
    const requestedTimezone = parsed.data.timezone;

    const defaultTimezone = requestedTimezone || 'UTC';
    const defaultDisplayName = requestedDisplayName || 'Player';
    const defaultCountryFlag = requestedFlag || '🌐';

    // Compute scrypt hash before opening a DB transaction so connections/locks aren't held during hashing
    const passwordHash = await hashPassword(parsed.data.password);

    let result:
      | { conflict: true }
      | {
          conflict: false;
          userId: string;
          displayName: string;
          countryFlag: string;
          linked: boolean;
        };

    try {
      result = await withTransaction(async (client) => {
        const existingEmailRes = await client.query<{ id: string }>(
          `SELECT id FROM users
           WHERE lower(email) = $1 AND deleted_at IS NULL
           LIMIT 1`,
          [email],
        );
        if ((existingEmailRes.rowCount ?? 0) > 0) {
          return { conflict: true as const };
        }

        if (currentUserId) {
          const currentRes = await client.query<{ id: string; auth_provider: string }>(
            `SELECT id, auth_provider FROM users
             WHERE id = $1 AND deleted_at IS NULL
             FOR UPDATE`,
            [currentUserId],
          );
          if (currentRes.rows[0]?.auth_provider === 'anonymous') {
            await client.query(
              `UPDATE users
               SET auth_provider = 'email',
                   email = $1,
                   password_hash = $2,
                   timezone = COALESCE($3, timezone),
                   platform = $4,
                   app_version = COALESCE($5, app_version),
                   last_login_at = now(),
                   last_seen_at = now(),
                   updated_at = now()
               WHERE id = $6`,
              [email, passwordHash, requestedTimezone ?? null, platform, appVersion, currentUserId],
            );

            const profRes = await client.query<{ display_name: string; country_flag: string }>(
              `UPDATE profiles
               SET display_name = COALESCE($1, display_name),
                   country_flag = COALESCE($2, country_flag),
                   updated_at = now()
               WHERE user_id = $3
               RETURNING display_name, country_flag`,
              [requestedDisplayName ?? null, requestedFlag ?? null, currentUserId],
            );

            const finalDisplayName = profRes.rows[0]?.display_name ?? defaultDisplayName;
            const finalCountryFlag = profRes.rows[0]?.country_flag ?? defaultCountryFlag;

            await recordAuthEvent(client, {
              userId: currentUserId,
              eventType: 'link_email',
              platform,
              appVersion,
              metadata: { provider: 'email', email },
            });

            return {
              conflict: false as const,
              userId: currentUserId,
              displayName: finalDisplayName,
              countryFlag: finalCountryFlag,
              linked: true,
            };
          }
        }

        const uRes = await client.query<{ id: string }>(
          `INSERT INTO users (
             auth_provider, email, password_hash, timezone, coin_balance,
             platform, app_version, last_login_at, last_seen_at, streak_freezes
           )
           VALUES ('email', $1, $2, $3, $4, $5, $6, now(), now(), 1)
           RETURNING id`,
          [email, passwordHash, defaultTimezone, STARTER_GOLD, platform, appVersion],
        );
        const id = uRes.rows[0]!.id;

        await client.query(
          `INSERT INTO profiles (user_id, display_name, country_flag)
           VALUES ($1, $2, $3)`,
          [id, defaultDisplayName, defaultCountryFlag],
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
          eventType: 'register_email',
          platform,
          appVersion,
          metadata: {
            provider: 'email',
            email,
            timezone: defaultTimezone,
            countryFlag: defaultCountryFlag,
          },
        });

        return {
          conflict: false as const,
          userId: id,
          displayName: defaultDisplayName,
          countryFlag: defaultCountryFlag,
          linked: false,
        };
      });
    } catch (err: unknown) {
      if (typeof err === 'object' && err !== null && 'code' in err && err.code === '23505') {
        return c.json(
          {
            error: 'email_taken',
            message: 'An account with that email already exists. Try signing in instead.',
          },
          409,
        );
      }
      throw err;
    }

    if (result.conflict) {
      return c.json(
        {
          error: 'email_taken',
          message: 'An account with that email already exists. Try signing in instead.',
        },
        409,
      );
    }

    notifyOpsEvent(result.linked ? 'link_email' : 'register_email', {
      userId: result.userId,
      email,
      displayName: result.displayName,
      countryFlag: result.countryFlag,
      platform,
      appVersion,
    });

    const token = await signAuthToken(result.userId, 'email');
    return c.json(
      {
        token,
        userId: result.userId,
        provider: 'email',
        email,
        displayName: result.displayName,
        isNewUser: !result.linked,
      },
      201,
    );
  });

  // Email + password sign-in
  app.post('/v1/auth/login', async (c) => {
    let rawBody: unknown;
    try {
      rawBody = await c.req.json();
    } catch {
      return c.json({ error: 'invalid_json', message: 'Malformed JSON body' }, 400);
    }

    const parsed = emailLoginSchema.safeParse(rawBody);
    if (!parsed.success) {
      return c.json(
        { error: 'validation_error', message: parsed.error.issues[0]?.message ?? 'Invalid input' },
        400,
      );
    }

    const email = parsed.data.email.toLowerCase();
    const { platform, appVersion } = extractClientMeta(c, parsed.data);

    const userRes = await pool.query<{
      id: string;
      email: string;
      password_hash: string | null;
      display_name: string;
    }>(
      `SELECT u.id, u.email, u.password_hash, p.display_name
       FROM users u
       JOIN profiles p ON p.user_id = u.id
       WHERE lower(u.email) = $1 AND u.deleted_at IS NULL
       LIMIT 1`,
      [email],
    );

    const row = userRes.rows[0];
    const passwordOk = await verifyPassword(parsed.data.password, row?.password_hash);
    if (!row || !passwordOk) {
      return c.json(
        { error: 'invalid_credentials', message: 'Incorrect email or password' },
        401,
      );
    }

    await withTransaction(async (client) => {
      await client.query(
        `UPDATE users
         SET last_login_at = now(),
             last_seen_at = now(),
             platform = $1,
             app_version = COALESCE($2, app_version),
             updated_at = now()
         WHERE id = $3`,
        [platform, appVersion, row.id],
      );

      await recordAuthEvent(client, {
        userId: row.id,
        eventType: 'login',
        platform,
        appVersion,
        metadata: { provider: 'email', email },
      });
    });

    notifyOpsEvent('login', {
      userId: row.id,
      email,
      displayName: row.display_name,
      platform,
      appVersion,
    });

    const token = await signAuthToken(row.id, 'email');
    return c.json(
      {
        token,
        userId: row.id,
        provider: 'email',
        email: row.email,
        displayName: row.display_name,
        isNewUser: false,
      },
      200,
    );
  });

  // Current authenticated user summary
  app.get('/v1/auth/me', requireAuth, async (c) => {
    const userId = c.get('userId');
    const res = await pool.query<{
      id: string;
      auth_provider: 'anonymous' | 'apple' | 'google' | 'email';
      email: string | null;
      created_at: Date;
      last_login_at: Date | null;
      display_name: string;
      country_flag: string;
    }>(
      `SELECT u.id, u.auth_provider, u.email, u.created_at, u.last_login_at,
              p.display_name, p.country_flag
       FROM users u
       JOIN profiles p ON p.user_id = u.id
       WHERE u.id = $1 AND u.deleted_at IS NULL`,
      [userId],
    );

    const row = res.rows[0];
    if (!row) {
      return c.json({ error: 'not_found', message: 'Account not found' }, 404);
    }

    return c.json({
      userId: row.id,
      authProvider: row.auth_provider,
      email: row.email,
      displayName: row.display_name,
      countryFlag: row.country_flag,
      createdAt:
        row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
      lastLoginAt: row.last_login_at
        ? row.last_login_at instanceof Date
          ? row.last_login_at.toISOString()
          : String(row.last_login_at)
        : null,
    });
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

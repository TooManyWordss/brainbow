import {
  createHmac,
  randomBytes,
  randomInt,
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
import { canSendMail, sendMail } from '../shared/mailer.js';
import { sanitizeDisplayName } from '../shared/names.js';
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
  | 'delete_account'
  | 'password_reset';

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
): Promise<{ userId: string; provider: string; issuedAt: number } | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecretBytes(), {
      issuer: JWT_ISSUER,
      algorithms: ['HS256'],
    });
    if (typeof payload.sub !== 'string' || !payload.sub) return null;
    const provider = typeof payload.provider === 'string' ? payload.provider : 'anonymous';
    return { userId: payload.sub, provider, issuedAt: payload.iat ?? 0 };
  } catch {
    return null;
  }
}

function extractBearer(authHeader: string | undefined): string | null {
  if (!authHeader) return null;
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  return match?.[1]?.trim() || null;
}

/** The account behind a session token, or why it is refused (deleted account, or signed out by a password reset). */
async function resolveSession(token: string): Promise<{ userId: string } | { reason: string }> {
  const verified = await verifyAuthToken(token);
  if (!verified) return { reason: 'Invalid or expired token' };
  const res = await pool.query<{ tokens_valid_after: Date | null }>(
    `SELECT tokens_valid_after FROM users WHERE id = $1 AND deleted_at IS NULL`,
    [verified.userId],
  );
  const row = res.rows[0];
  if (!row) return { reason: 'Account not found' };
  // token times are whole seconds
  if (row.tokens_valid_after && verified.issuedAt < Math.floor(row.tokens_valid_after.getTime() / 1000)) {
    return { reason: 'Signed out by a password change' };
  }
  return { userId: verified.userId };
}

export const requireAuth: MiddlewareHandler<{ Variables: AppVariables }> = async (c, next) => {
  const token = extractBearer(c.req.header('Authorization'));
  if (!token) {
    return c.json({ error: 'unauthorized', message: 'Missing bearer token' }, 401);
  }
  const session = await resolveSession(token);
  if ('reason' in session) {
    return c.json({ error: 'unauthorized', message: session.reason }, 401);
  }
  c.set('userId', session.userId);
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
    const session = await resolveSession(token);
    if ('reason' in session) {
      return c.json({ error: 'unauthorized', message: session.reason }, 401);
    }
    c.set('userId', session.userId);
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
  displayName: z.string().trim().min(1).max(64).optional(),
  platform: z.string().trim().max(16).optional(),
  appVersion: z.string().trim().max(32).optional(),
});

const signInBodySchema = z.object({
  provider: z.enum(['apple', 'google']),
  providerSub: z.string().trim().min(1).max(255).optional(),
  identityToken: z.string().min(1).max(8192).optional(),
  email: z.string().trim().email().max(255).optional(),
  timezone: z.string().trim().min(1).max(64).optional(),
  displayName: z.string().trim().min(1).max(64).optional(),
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

const forgotSchema = z.object({ email: z.string().trim().email().max(255) });

const resetSchema = z.object({
  email: z.string().trim().email().max(255),
  code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code from the email'),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

const RESET_TTL_MIN = 15;
const RESET_MAX_ATTEMPTS = 5;
const RESET_MAX_PER_HOUR = 3;
const RESET_MAX_PER_DAY = 8;

function hashResetCode(userId: string, code: string): string {
  return createHmac('sha256', getJwtSecret()).update(`reset:${userId}:${code}`).digest('hex');
}

export async function verifyProviderAssertion(params: {
  provider: 'apple' | 'google';
  providerSub?: string;
  identityToken?: string;
}): Promise<{ ok: boolean; sub: string; email?: string; reason?: string }> {
  // Real cryptographic JWKS verification whenever identityToken is supplied (or always in production)
  if (params.identityToken) {
    try {
      if (params.provider === 'apple') {
        // APPLE_SERVICE_ID is the website's id; APPLE_CLIENT_IDS holds the app's bundle id
        const audiences = parseCsvEnv('APPLE_CLIENT_IDS', 'APPLE_CLIENT_ID', 'APPLE_SERVICE_ID');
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
        // Apple sends email_verified as a boolean or as the text "true"
        const email =
          typeof payload.email === 'string' && String(payload.email_verified ?? 'true') === 'true'
            ? payload.email
            : undefined;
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
        typeof payload.email === 'string' && payload.email_verified === true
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

interface NewAccount {
  provider: 'anonymous' | 'email' | 'apple' | 'google';
  providerSub?: string;
  email?: string | null;
  emailVerified?: boolean;
  passwordHash?: string;
  timezone: string;
  displayName: string;
  countryFlag: string;
  platform: ClientPlatform;
  appVersion: string | null;
}

/** Creates the user, profile, starter gold and starter background in one go. */
async function createAccount(client: PoolClient, a: NewAccount): Promise<string> {
  const uRes = await client.query<{ id: string }>(
    `INSERT INTO users (
       auth_provider, provider_sub, email, email_verified_at, password_hash, timezone, coin_balance,
       platform, app_version, last_login_at, last_seen_at, streak_freezes
     )
     VALUES ($1, $2, $3, CASE WHEN $4 THEN now() END, $5, $6, $7, $8, $9, now(), now(), 1)
     RETURNING id`,
    [
      a.provider,
      a.providerSub ?? null,
      a.email ?? null,
      Boolean(a.email && a.emailVerified),
      a.passwordHash ?? null,
      a.timezone,
      STARTER_GOLD,
      a.platform,
      a.appVersion,
    ],
  );
  const id = uRes.rows[0]!.id;
  await client.query(
    `INSERT INTO profiles (user_id, display_name, country_flag) VALUES ($1, $2, $3)`,
    [id, a.displayName, a.countryFlag],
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
  return id;
}

interface ProviderSignIn {
  provider: 'apple' | 'google';
  sub: string;
  /** only an address the provider vouches for */
  email: string | null;
  currentUserId?: string;
  displayName?: string;
  countryFlag?: string;
  timezone?: string;
  platform: ClientPlatform;
  hasExplicitPlatform: boolean;
  appVersion: string | null;
}

interface ProviderSignInResult {
  userId: string;
  isNewUser: boolean;
  /** true when the caller was playing as someone else (a guest) and is now in their existing account */
  switched: boolean;
  email: string | null;
  displayName: string;
  platform: ClientPlatform;
  appVersion: string | null;
}

/**
 * Google / Apple sign-in and linking, one set of rules for both:
 *  1. this Google/Apple account has been used before -> that player
 *  2. its verified email belongs to an existing player -> the same person, so attach it to them
 *  3. a guest (or email player) is signed in -> attach it to them, keeping their progress
 *  4. otherwise a new player
 */
async function resolveProviderSignIn(client: PoolClient, p: ProviderSignIn): Promise<ProviderSignInResult> {
  const email = p.email?.trim().toLowerCase() || null;
  const linkEvent: AuthEventType = p.provider === 'apple' ? 'link_apple' : 'link_google';

  const known = await client.query<{ user_id: string }>(
    `SELECT i.user_id FROM user_identities i
     JOIN users u ON u.id = i.user_id AND u.deleted_at IS NULL
     WHERE i.provider = $1 AND i.provider_sub = $2`,
    [p.provider, p.sub],
  );
  let userId = known.rows[0]?.user_id ?? null;
  let attached = false;
  let isNewUser = false;

  if (!userId && email) {
    const owner = await client.query<{ id: string; email_verified_at: Date | null; password_hash: string | null }>(
      `SELECT id, email_verified_at, password_hash FROM users
       WHERE lower(email) = $1 AND deleted_at IS NULL
       FOR UPDATE`,
      [email],
    );
    const row = owner.rows[0];
    if (row) {
      userId = row.id;
      attached = true;
      if (!row.email_verified_at && row.id !== p.currentUserId) {
        // Whoever typed this address at sign-up never proved it was theirs; the provider just did.
        // Drop that password and its sessions so nobody else keeps a way in ("Forgot password" sets a new one).
        await client.query(
          `UPDATE users SET password_hash = NULL, tokens_valid_after = now() WHERE id = $1`,
          [row.id],
        );
      }
    }
  }

  if (!userId && p.currentUserId) {
    userId = p.currentUserId;
    attached = true;
  }

  const safeName = p.displayName ? sanitizeDisplayName(p.displayName.slice(0, 16)) : null;

  if (!userId) {
    userId = await createAccount(client, {
      provider: p.provider,
      providerSub: p.sub,
      email,
      emailVerified: true,
      timezone: p.timezone || 'UTC',
      displayName: safeName ?? 'Player',
      countryFlag: p.countryFlag && FLAGS.has(p.countryFlag) ? p.countryFlag : '🌐',
      platform: p.platform,
      appVersion: p.appVersion,
    });
    attached = true;
    isNewUser = true;
  }

  if (attached) {
    await client.query(
      `INSERT INTO user_identities (provider, provider_sub, user_id, email) VALUES ($1, $2, $3, $4)`,
      [p.provider, p.sub, userId, email],
    );
  }

  const switched = Boolean(p.currentUserId && p.currentUserId !== userId);
  let mergedFromUserId: string | undefined;
  if (switched) {
    // bring over what the guest unlocked, and drop the guest if it never solved anything
    const guest = await client.query<{ auth_provider: string; total_solved: number }>(
      `SELECT u.auth_provider, p.total_solved FROM users u JOIN profiles p ON p.user_id = u.id
       WHERE u.id = $1 FOR UPDATE OF u`,
      [p.currentUserId],
    );
    if (guest.rows[0]?.auth_provider === 'anonymous') {
      await client.query(
        `INSERT INTO user_inventory (user_id, item_key, acquired_via, price_paid)
         SELECT $1, item_key, acquired_via, price_paid FROM user_inventory WHERE user_id = $2
         ON CONFLICT (user_id, item_key) DO NOTHING`,
        [userId, p.currentUserId],
      );
      if (guest.rows[0].total_solved === 0) {
        await client.query(`DELETE FROM users WHERE id = $1`, [p.currentUserId]);
      }
      mergedFromUserId = p.currentUserId;
    }
  }

  const updated = await client.query<{ platform: ClientPlatform; app_version: string | null; email: string | null }>(
    `UPDATE users
     SET auth_provider = $1,
         provider_sub = $2,
         email = COALESCE(email, $3),
         email_verified_at = CASE
           WHEN $3::text IS NOT NULL AND lower(COALESCE(email, $3)) = $3 THEN COALESCE(email_verified_at, now())
           ELSE email_verified_at END,
         platform = COALESCE($4, platform),
         app_version = COALESCE($5, app_version),
         last_login_at = now(),
         last_seen_at = now(),
         updated_at = now()
     WHERE id = $6
     RETURNING platform, app_version, email`,
    [p.provider, p.sub, email, p.hasExplicitPlatform ? p.platform : null, p.appVersion, userId],
  );
  const row = updated.rows[0]!;

  // the provider's name is only used while the player has not picked one
  const prof = await client.query<{ display_name: string }>(
    `UPDATE profiles
     SET display_name = CASE WHEN display_name = 'Player' AND $2::text IS NOT NULL THEN $2 ELSE display_name END
     WHERE user_id = $1
     RETURNING display_name`,
    [userId, safeName],
  );

  await recordAuthEvent(client, {
    userId,
    eventType: attached || p.currentUserId ? linkEvent : 'login',
    platform: row.platform,
    appVersion: row.app_version,
    metadata: {
      provider: p.provider,
      hasEmail: Boolean(email),
      ...(isNewUser ? { via: 'signin_register' } : {}),
      ...(mergedFromUserId ? { mergedFromUserId } : {}),
    },
  });

  return {
    userId,
    isNewUser,
    switched,
    email: row.email,
    displayName: prof.rows[0]?.display_name ?? 'Player',
    platform: row.platform,
    appVersion: row.app_version,
  };
}

/** Two taps at once can both try to add the same sign-in; the second try finds the first one's row. */
async function withUniqueRetry<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err: unknown) {
    if (typeof err === 'object' && err !== null && 'code' in err && err.code === '23505') return fn();
    throw err;
  }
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
    const displayName = sanitizeDisplayName(parsed.data?.displayName || 'Player') ?? 'Player';
    const rawFlag = parsed.data?.countryFlag || '🌐';
    const countryFlag = FLAGS.has(rawFlag) ? rawFlag : '🌐';
    const { platform, appVersion } = extractClientMeta(c, parsed.data);

    const userId = await withTransaction(async (client) => {
      const id = await createAccount(client, {
        provider: 'anonymous',
        timezone,
        displayName,
        countryFlag,
        platform,
        appVersion,
      });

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

    const { provider, providerSub, identityToken } = parsed.data;
    const { platform, hasExplicitPlatform, appVersion } = extractClientMeta(c, parsed.data);
    const assertion = await verifyProviderAssertion({ provider, providerSub, identityToken });
    if (!assertion.ok) {
      return c.json(
        { error: 'provider_verification_failed', message: assertion.reason ?? 'Invalid token' },
        401,
      );
    }

    const result = await withUniqueRetry(() =>
      withTransaction((client) =>
        resolveProviderSignIn(client, {
          provider,
          sub: assertion.sub,
          // an address in the request body proves nothing; it is only used by the local dev sign-in
          email: assertion.email ?? (isProduction() ? null : (parsed.data.email ?? null)),
          currentUserId,
          displayName: parsed.data.displayName,
          platform,
          hasExplicitPlatform,
          appVersion,
        }),
      ),
    );

    notifyOpsEvent('account_linked', {
      userId: result.userId,
      provider,
      platform: result.platform,
      appVersion: result.appVersion,
    });

    const token = await signAuthToken(result.userId, provider);
    return c.json({
      token,
      userId: result.userId,
      provider,
      email: result.email,
      displayName: result.displayName,
      switched: result.switched,
      isNewUser: false,
    });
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

    const { provider, providerSub, identityToken } = parsed.data;
    const { platform, appVersion } = extractClientMeta(c, parsed.data);
    const assertion = await verifyProviderAssertion({ provider, providerSub, identityToken });
    if (!assertion.ok) {
      return c.json(
        { error: 'provider_verification_failed', message: assertion.reason ?? 'Invalid token' },
        401,
      );
    }

    const result = await withUniqueRetry(() =>
      withTransaction((client) =>
        resolveProviderSignIn(client, {
          provider,
          sub: assertion.sub,
          email: assertion.email ?? (isProduction() ? null : (parsed.data.email ?? null)),
          displayName: parsed.data.displayName,
          countryFlag: parsed.data.countryFlag,
          timezone: parsed.data.timezone,
          platform,
          hasExplicitPlatform: true,
          appVersion,
        }),
      ),
    );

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
        email: result.email,
        displayName: result.displayName,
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
      ? sanitizeDisplayName(parsed.data.displayName)
      : undefined;
    if (requestedDisplayName === null) {
      return c.json({ error: 'invalid_display_name', message: 'Please choose a different player name' }, 400);
    }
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

        const id = await createAccount(client, {
          provider: 'email',
          email,
          passwordHash,
          timezone: defaultTimezone,
          displayName: defaultDisplayName,
          countryFlag: defaultCountryFlag,
          platform,
          appVersion,
        });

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

  // Forgot password, step 1: email a 6-digit code. The answer is the same whether or not the address has an account.
  app.post('/v1/auth/password/forgot', async (c) => {
    if (!canSendMail()) {
      return c.json(
        { error: 'reset_unavailable', message: 'Password reset is not available right now' },
        503,
      );
    }
    const parsed = forgotSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) {
      return c.json({ error: 'validation_error', message: 'Enter a valid email address' }, 400);
    }
    const email = parsed.data.email.toLowerCase();

    const issued = await withTransaction(async (client) => {
      const res = await client.query<{ id: string; display_name: string }>(
        `SELECT u.id, p.display_name FROM users u JOIN profiles p ON p.user_id = u.id
         WHERE lower(u.email) = $1 AND u.deleted_at IS NULL
         FOR UPDATE OF u`,
        [email],
      );
      const user = res.rows[0];
      if (!user) return null;
      const recent = await client.query<{ hour: number; day: number }>(
        `SELECT COUNT(*) FILTER (WHERE created_at > now() - INTERVAL '1 hour')::int AS hour,
                COUNT(*)::int AS day
         FROM password_resets WHERE user_id = $1 AND created_at > now() - INTERVAL '1 day'`,
        [user.id],
      );
      if (recent.rows[0]!.hour >= RESET_MAX_PER_HOUR || recent.rows[0]!.day >= RESET_MAX_PER_DAY) return null;

      const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
      // only the newest code works
      await client.query(`UPDATE password_resets SET used_at = now() WHERE user_id = $1 AND used_at IS NULL`, [user.id]);
      await client.query(
        `INSERT INTO password_resets (user_id, code_hash, expires_at)
         VALUES ($1, $2, now() + make_interval(mins => $3))`,
        [user.id, hashResetCode(user.id, code), RESET_TTL_MIN],
      );
      return { code };
    });

    if (issued) {
      const { code } = issued;
      try {
        await sendMail({
          to: email,
          subject: `${code} is your Brainbow code`,
          text: `Your Brainbow password reset code is ${code}\n\nIt works for ${RESET_TTL_MIN} minutes. If you didn't ask for it, you can ignore this email. Your password stays the same.`,
          html: `<div style="font-family:system-ui,-apple-system,Segoe UI,sans-serif;max-width:420px;margin:0 auto;padding:24px;color:#1c1c1e">
<p style="font-size:16px;margin:0 0 16px">Your Brainbow password reset code:</p>
<p style="font-size:34px;font-weight:700;letter-spacing:6px;margin:0 0 16px">${code}</p>
<p style="font-size:14px;color:#5f5f66;margin:0">It works for ${RESET_TTL_MIN} minutes. If you didn't ask for it, you can ignore this email. Your password stays the same.</p>
</div>`,
        });
      } catch (err) {
        console.error('[auth] reset email failed:', err instanceof Error ? err.message : err);
        return c.json(
          { error: 'mail_failed', message: 'We couldn’t send the email. Please try again in a few minutes.' },
          502,
        );
      }
    }

    return c.json({ ok: true, expiresInMin: RESET_TTL_MIN });
  });

  // Forgot password, step 2: code + new password. Signs the player in here and out everywhere else.
  app.post('/v1/auth/password/reset', async (c) => {
    const parsed = resetSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) {
      return c.json(
        { error: 'validation_error', message: parsed.error.issues[0]?.message ?? 'Invalid input' },
        400,
      );
    }
    const email = parsed.data.email.toLowerCase();
    const { platform, appVersion } = extractClientMeta(c);
    const passwordHash = await hashPassword(parsed.data.password);

    const done = await withTransaction(async (client) => {
      const res = await client.query<{ id: string; user_id: string; code_hash: string; display_name: string }>(
        `SELECT r.id, r.user_id, r.code_hash, p.display_name
         FROM password_resets r
         JOIN users u ON u.id = r.user_id AND u.deleted_at IS NULL
         JOIN profiles p ON p.user_id = u.id
         WHERE lower(u.email) = $1 AND r.used_at IS NULL AND r.expires_at > now() AND r.attempts < $2
         ORDER BY r.created_at DESC
         LIMIT 1
         FOR UPDATE OF r`,
        [email, RESET_MAX_ATTEMPTS],
      );
      const row = res.rows[0];
      if (!row) return null;

      const given = Buffer.from(hashResetCode(row.user_id, parsed.data.code), 'hex');
      const stored = Buffer.from(row.code_hash, 'hex');
      if (given.length !== stored.length || !timingSafeEqual(given, stored)) {
        await client.query(`UPDATE password_resets SET attempts = attempts + 1 WHERE id = $1`, [row.id]);
        return null;
      }

      await client.query(`UPDATE password_resets SET used_at = now() WHERE id = $1`, [row.id]);
      await client.query(
        `UPDATE users
         SET password_hash = $1,
             tokens_valid_after = now(),
             email_verified_at = COALESCE(email_verified_at, now()),
             last_login_at = now(), last_seen_at = now(), updated_at = now()
         WHERE id = $2`,
        [passwordHash, row.user_id],
      );
      await recordAuthEvent(client, {
        userId: row.user_id,
        eventType: 'password_reset',
        platform,
        appVersion,
      });
      return { userId: row.user_id, displayName: row.display_name };
    });

    if (!done) {
      return c.json(
        { error: 'invalid_code', message: 'That code is wrong or has expired. Check it, or ask for a new one.' },
        400,
      );
    }

    const token = await signAuthToken(done.userId, 'email');
    return c.json({ token, userId: done.userId, provider: 'email', email, displayName: done.displayName });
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

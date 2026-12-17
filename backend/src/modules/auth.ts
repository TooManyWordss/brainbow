import { Hono, type MiddlewareHandler } from 'hono';
import { SignJWT, jwtVerify } from 'jose';
import { z } from 'zod';
import { pool, withTransaction } from '../db/pool.js';
import { FLAGS, STARTER_GOLD } from '../shared/catalog.js';

export type AppVariables = {
  userId: string;
};

export type OptionalAuthVariables = {
  userId?: string;
};

const JWT_ISSUER = 'brainbow-api';
const JWT_EXPIRES_IN = '90d';

function getJwtSecretBytes(): Uint8Array {
  const secret =
    process.env.JWT_SECRET || 'brainbow-dev-secret-fallback-change-in-production-32b';
  return new TextEncoder().encode(secret);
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
  })
  .optional();

const linkBodySchema = z.object({
  provider: z.enum(['apple', 'google']),
  providerSub: z.string().trim().min(1).max(255),
  identityToken: z.string().min(1).max(8192).optional(),
  email: z.string().trim().email().max(255).optional(),
});

async function verifyProviderAssertion(params: {
  provider: 'apple' | 'google';
  providerSub: string;
  identityToken?: string;
}): Promise<{ ok: boolean; sub: string; reason?: string }> {
  const allowDev =
    process.env.ALLOW_DEV_AUTH_LINK === 'true' || process.env.NODE_ENV !== 'production';

  if (allowDev) {
    return { ok: true, sub: params.providerSub };
  }

  if (!params.identityToken) {
    return { ok: false, sub: '', reason: 'identityToken is required in production' };
  }

  // Production hook: integrate Apple JWKS (appleid.apple.com/auth/keys) / Google JWKS
  // (www.googleapis.com/oauth2/v3/certs) verification here.
  return { ok: false, sub: '', reason: 'Provider token verification not configured' };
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

    const userId = await withTransaction(async (client) => {
      const uRes = await client.query<{ id: string }>(
        `INSERT INTO users (auth_provider, timezone, coin_balance)
         VALUES ('anonymous', $1, $2)
         RETURNING id`,
        [timezone, STARTER_GOLD],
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

      return id;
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

    const { provider, providerSub, identityToken, email } = parsed.data;
    const assertion = await verifyProviderAssertion({ provider, providerSub, identityToken });
    if (!assertion.ok) {
      return c.json(
        { error: 'provider_verification_failed', message: assertion.reason ?? 'Invalid token' },
        401,
      );
    }

    const targetUserId = await withTransaction(async (client) => {
      const existingRes = await client.query<{ id: string }>(
        `SELECT id FROM users
         WHERE auth_provider = $1 AND provider_sub = $2 AND deleted_at IS NULL
         FOR UPDATE`,
        [provider, assertion.sub],
      );

      const existing = existingRes.rows[0];
      if (existing) {
        if (existing.id === currentUserId) {
          if (email) {
            await client.query(
              `UPDATE users SET email = COALESCE($1, email), updated_at = now() WHERE id = $2`,
              [email, currentUserId],
            );
          }
          return currentUserId;
        }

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
        }
        return existing.id;
      }

      await client.query(
        `UPDATE users
         SET auth_provider = $1,
             provider_sub = $2,
             email = COALESCE($3, email),
             updated_at = now()
         WHERE id = $4`,
        [provider, assertion.sub, email ?? null, currentUserId],
      );
      return currentUserId;
    });

    const token = await signAuthToken(targetUserId, provider);
    return c.json({ token, userId: targetUserId, provider });
  });

  app.delete('/v1/me', requireAuth, async (c) => {
    const userId = c.get('userId');
    await pool.query(`DELETE FROM users WHERE id = $1`, [userId]);
    return c.json({ ok: true });
  });

  return app;
}

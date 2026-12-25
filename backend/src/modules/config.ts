import { createHash } from 'node:crypto';
import { Hono } from 'hono';
import { z } from 'zod';
import { pool } from '../db/pool.js';
import {
  GAMES,
  GOLD_PACK_SKUS,
  HINT_COST,
  PLUS_SKUS,
} from '../shared/catalog.js';
import { getSupportEmail } from '../shared/env.js';
import { canSendMail } from '../shared/mailer.js';
import { requireAdminKey } from './admin.js';

const PACK_KEY_RE = /^[a-z0-9][a-z0-9._-]{1,62}$/;
const CONFIG_CACHE_TTL_MS = 60_000;

const publishPackSchema = z.object({
  payload: z.record(z.unknown()).or(z.array(z.unknown())),
});

interface CachedConfig {
  body: Record<string, unknown>;
  etag: string;
  expiresAt: number;
}

function etagMatches(ifNoneMatch: string | undefined, etag: string): boolean {
  if (!ifNoneMatch) return false;
  if (ifNoneMatch.trim() === '*') return true;
  return ifNoneMatch
    .split(',')
    .map((part) => part.trim().replace(/^W\//i, ''))
    .includes(etag);
}

let configCache: CachedConfig | null = null;
let configInFlight: Promise<CachedConfig> | null = null;
let configGeneration = 0;

export function invalidateConfigCache(): void {
  configGeneration += 1;
  configCache = null;
}

async function loadConfigSnapshot(): Promise<CachedConfig> {
  const now = Date.now();
  if (configCache && configCache.expiresAt > now) {
    return configCache;
  }
  if (configInFlight) {
    return configInFlight;
  }

  const gen = configGeneration;
  const loader = (async (): Promise<CachedConfig> => {
    const packsRes = await pool.query<{
      pack_key: string;
      version: number;
      updated_at: Date;
    }>(`SELECT pack_key, version, updated_at FROM content_packs ORDER BY pack_key ASC`);

    const contentPacks: Record<string, { version: number; updatedAt: string }> = {};
    for (const row of packsRes.rows) {
      contentPacks[row.pack_key] = {
        version: row.version,
        updatedAt: row.updated_at.toISOString(),
      };
    }

    const body: Record<string, unknown> = {
      minAppVersion: process.env.MIN_APP_VERSION?.trim() || '1.0.0',
      latestAppVersion: process.env.LATEST_APP_VERSION?.trim() || '1.2.0',
      features: {
        freeArchiveDays: 7,
        plusMonthlyFreezes: 2,
        starterFreezes: 1,
        hintCost: HINT_COST,
        dailySpectrumTarget: new Set(GAMES.map((g) => g.intel)).size,
        totalGames: GAMES.length,
        leaderboardScopes: ['global', 'country', 'weekly'],
      },
      skus: {
        goldPacks: Object.keys(GOLD_PACK_SKUS),
        plusPlans: Object.keys(PLUS_SKUS),
      },
      auth: {
        googleClientId:
          (process.env.GOOGLE_CLIENT_IDS || process.env.GOOGLE_CLIENT_ID || '')
            .split(',')[0]
            ?.trim() || null,
        // the website signs in with a Services ID, never with the app's bundle id
        appleClientId: process.env.APPLE_SERVICE_ID?.trim() || null,
        passwordReset: canSendMail(),
        devProviderSignIn: process.env.NODE_ENV !== 'production',
      },
      legal: {
        privacyUrl: '/legal/privacy',
        termsUrl: '/legal/terms',
        accountDeletionUrl: '/legal/account-deletion',
        supportEmail: getSupportEmail(),
      },
      contentPacks,
    };

    const hash = createHash('sha1').update(JSON.stringify(body)).digest('base64url').slice(0, 16);
    const snapshot: CachedConfig = {
      body,
      etag: `"cfg-${hash}"`,
      expiresAt: Date.now() + CONFIG_CACHE_TTL_MS,
    };

    if (gen === configGeneration) {
      configCache = snapshot;
    }
    return snapshot;
  })().finally(() => {
    if (configInFlight === loader) {
      configInFlight = null;
    }
  });

  configInFlight = loader;
  return loader;
}

export function createConfigRoutes(): Hono {
  const app = new Hono();

  // Public remote app config (60s in-memory cache with singleflight + ETag/304)
  app.get('/v1/config', async (c) => {
    const cached = await loadConfigSnapshot();

    c.header('ETag', cached.etag);
    c.header('Cache-Control', 'public, max-age=60, stale-while-revalidate=120');
    if (etagMatches(c.req.header('If-None-Match'), cached.etag)) {
      return c.body(null, 304);
    }

    return c.json(cached.body);
  });

  // Public remote content pack loader with ETag caching (for OTA puzzle expansion)
  app.get('/v1/content/:packKey', async (c) => {
    const packKey = c.req.param('packKey').trim().toLowerCase();
    if (!PACK_KEY_RE.test(packKey)) {
      return c.json({ error: 'invalid_pack_key', message: 'Invalid pack key format' }, 400);
    }

    const res = await pool.query<{
      pack_key: string;
      version: number;
      payload: unknown;
      updated_at: Date;
    }>(
      `SELECT pack_key, version, payload, updated_at
       FROM content_packs
       WHERE pack_key = $1`,
      [packKey],
    );

    const row = res.rows[0];
    if (!row) {
      return c.json({ error: 'not_found', message: 'Content pack not found' }, 404);
    }

    const etag = `"${row.pack_key}-v${row.version}"`;
    if (etagMatches(c.req.header('If-None-Match'), etag)) {
      c.header('ETag', etag);
      c.header('Cache-Control', 'public, max-age=300');
      return c.body(null, 304);
    }

    c.header('ETag', etag);
    c.header('Cache-Control', 'public, max-age=300');
    return c.json({
      packKey: row.pack_key,
      version: row.version,
      updatedAt: row.updated_at.toISOString(),
      payload: row.payload,
    });
  });

  // Admin-only content pack publisher (increments version atomically)
  app.put('/v1/admin/content/:packKey', requireAdminKey, async (c) => {
    const packKey = c.req.param('packKey').trim().toLowerCase();
    if (!PACK_KEY_RE.test(packKey)) {
      return c.json({ error: 'invalid_pack_key', message: 'Invalid pack key format' }, 400);
    }

    let rawBody: unknown;
    try {
      rawBody = await c.req.json();
    } catch {
      return c.json({ error: 'invalid_json', message: 'Malformed JSON body' }, 400);
    }

    const parsed = publishPackSchema.safeParse(rawBody);
    if (!parsed.success) {
      return c.json(
        { error: 'validation_error', message: parsed.error.issues[0]?.message ?? 'Invalid payload' },
        400,
      );
    }

    const res = await pool.query<{
      pack_key: string;
      version: number;
      updated_at: Date;
    }>(
      `INSERT INTO content_packs (pack_key, version, payload, updated_at)
       VALUES ($1, 1, $2::jsonb, now())
       ON CONFLICT (pack_key) DO UPDATE SET
         version = content_packs.version + 1,
         payload = EXCLUDED.payload,
         updated_at = now()
       RETURNING pack_key, version, updated_at`,
      [packKey, JSON.stringify(parsed.data.payload)],
    );

    invalidateConfigCache();

    const row = res.rows[0]!;
    return c.json({
      ok: true,
      packKey: row.pack_key,
      version: row.version,
      updatedAt: row.updated_at.toISOString(),
    });
  });

  return app;
}

import { Hono } from 'hono';
import { z } from 'zod';
import { pool } from '../db/pool.js';
import {
  GAMES,
  GOLD_PACK_SKUS,
  HINT_COST,
  PLUS_SKUS,
} from '../shared/catalog.js';
import { requireAdminKey } from './admin.js';

const PACK_KEY_RE = /^[a-z0-9][a-z0-9._-]{1,62}$/;

const publishPackSchema = z.object({
  payload: z.record(z.unknown()).or(z.array(z.unknown())),
});

export function createConfigRoutes(): Hono {
  const app = new Hono();

  // Public remote app config (edge/browser cacheable for 5 min)
  app.get('/v1/config', async (c) => {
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

    c.header('Cache-Control', 'public, max-age=300');
    return c.json({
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
        appleClientId:
          (process.env.APPLE_CLIENT_IDS || process.env.APPLE_CLIENT_ID || '')
            .split(',')[0]
            ?.trim() || null,
        devProviderSignIn: process.env.NODE_ENV !== 'production',
      },
      legal: {
        privacyUrl: '/legal/privacy',
        termsUrl: '/legal/terms',
        accountDeletionUrl: '/legal/account-deletion',
      },
      contentPacks,
    });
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
    if (c.req.header('If-None-Match') === etag) {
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

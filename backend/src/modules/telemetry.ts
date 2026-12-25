import { createHash } from 'node:crypto';
import { Hono } from 'hono';
import { z } from 'zod';
import { pool } from '../db/pool.js';
import { GAMES } from '../shared/catalog.js';
import { notifyOpsEvent } from '../shared/notify.js';
import { requireAdminKey } from './admin.js';
import { extractClientMeta, type ClientPlatform } from './auth.js';

/* Crash reports and usage counts, kept in our own database. Nothing here is tied to a player:
   counts are plain totals per day, and error texts are scrubbed of emails, tokens and links' extras. */

const CLIENT_EVENTS = new Set(['app_open', 'game_quit', 'signup_open', 'share']);
const GAME_IDS = new Set(GAMES.map((g) => g.id));
/** New kinds of error we will store; after this only known ones are counted, so nobody can fill the table. */
const MAX_DISTINCT_ERRORS = 500;

const telemetrySchema = z.object({
  events: z
    .array(z.object({ name: z.string().max(32), detail: z.string().max(32).optional() }))
    .max(20)
    .optional(),
  errors: z
    .array(
      z.object({
        message: z.string().min(1).max(2000),
        stack: z.string().max(8000).optional(),
        place: z.string().max(200).optional(),
      }),
    )
    .max(5)
    .optional(),
});

export function scrub(text: string, max: number): string {
  return text
    .replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, '')
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '<email>')
    .replace(/eyJ[\w-]+\.[\w-]+(\.[\w-]+)?/g, '<token>')
    .replace(/postgres(ql)?:\/\/\S+/gi, '<database>')
    .replace(/(https?:\/\/[^\s?#)]+)[?#][^\s):]*/g, '$1')
    .slice(0, max);
}

export async function countUsage(
  event: string,
  detail = '',
  platform: ClientPlatform = 'web',
  by = 1,
): Promise<void> {
  try {
    await pool.query(
      `INSERT INTO usage_daily (day, event, detail, platform, count)
       VALUES ((now() AT TIME ZONE 'UTC')::date, $1, $2, $3, $4)
       ON CONFLICT (day, event, detail, platform) DO UPDATE SET count = usage_daily.count + EXCLUDED.count`,
      [event, detail, platform, by],
    );
  } catch (err) {
    console.error('[telemetry] count failed:', err instanceof Error ? err.message : err);
  }
}

export async function recordError(e: {
  source: 'web' | 'api';
  message: string;
  stack?: string;
  place?: string;
  platform?: ClientPlatform;
  appVersion?: string | null;
}): Promise<void> {
  try {
    const message = scrub(e.message, 300) || 'Unknown error';
    const stack = scrub(e.stack ?? '', 3000);
    const place = scrub(e.place ?? '', 120);
    // numbers vary between two reports of the same bug, so they don't take part in telling errors apart
    const topFrame = stack.split('\n').find((l) => /:\d+:\d+/.test(l)) ?? '';
    const fingerprint = createHash('sha1')
      .update([e.source, message.replace(/\d+/g, '#'), topFrame.trim()].join('|'))
      .digest('hex')
      .slice(0, 20);
    const res = await pool.query<{ is_new: boolean }>(
      `INSERT INTO app_errors (fingerprint, source, message, stack, place, platform, app_version)
       SELECT $1, $2, $3, $4, $5, $6, $7
       WHERE EXISTS (SELECT 1 FROM app_errors WHERE fingerprint = $1)
          OR (SELECT COUNT(*) FROM app_errors) < $8
       ON CONFLICT (fingerprint) DO UPDATE SET
         count = app_errors.count + 1, last_seen = now(), resolved_at = NULL,
         place = EXCLUDED.place, platform = EXCLUDED.platform, app_version = EXCLUDED.app_version
       RETURNING (xmax = 0) AS is_new`,
      [fingerprint, e.source, message, stack, place, e.platform ?? 'web', e.appVersion ?? null, MAX_DISTINCT_ERRORS],
    );
    if (res.rows[0]?.is_new) {
      notifyOpsEvent('new_error', { source: e.source, message, place, appVersion: e.appVersion });
    }
  } catch (err) {
    console.error('[telemetry] error report failed:', err instanceof Error ? err.message : err);
  }
}

export async function pruneTelemetry(): Promise<void> {
  await pool.query(`DELETE FROM app_errors WHERE last_seen < now() - INTERVAL '90 days'`);
  await pool.query(`DELETE FROM usage_daily WHERE day < CURRENT_DATE - 400`);
}

export function createTelemetryRoutes(): Hono {
  const app = new Hono();

  app.post('/v1/telemetry', async (c) => {
    const parsed = telemetrySchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: 'validation_error', message: 'Invalid report' }, 400);
    const { platform, appVersion } = extractClientMeta(c);

    const counts = new Map<string, { name: string; detail: string; n: number }>();
    for (const ev of parsed.data.events ?? []) {
      if (!CLIENT_EVENTS.has(ev.name)) continue;
      const detail = ev.detail && GAME_IDS.has(ev.detail) ? ev.detail : '';
      const key = `${ev.name}|${detail}`;
      const cur = counts.get(key) ?? { name: ev.name, detail, n: 0 };
      cur.n += 1;
      counts.set(key, cur);
    }
    for (const { name, detail, n } of counts.values()) await countUsage(name, detail, platform, n);
    for (const e of parsed.data.errors ?? []) {
      await recordError({ source: 'web', ...e, platform, appVersion });
    }
    return c.json({ ok: true });
  });

  // Everything the "Health & usage" part of /admin shows
  app.get('/v1/admin/health', requireAdminKey, async (c) => {
    const [errors, days, games, funnel] = await Promise.all([
      pool.query(
        `SELECT fingerprint, source, message, stack, place, platform, app_version, count, first_seen, last_seen
         FROM app_errors WHERE resolved_at IS NULL ORDER BY last_seen DESC LIMIT 50`,
      ),
      pool.query(
        `WITH d AS (
           SELECT generate_series((now() AT TIME ZONE 'UTC')::date - 13, (now() AT TIME ZONE 'UTC')::date, '1 day')::date AS day
         ), opens AS (
           SELECT day, SUM(count) FILTER (WHERE event = 'app_open')::int AS opens,
                  SUM(count) FILTER (WHERE event = 'game_start')::int AS starts,
                  SUM(count) FILTER (WHERE event = 'share')::int AS shares
           FROM usage_daily GROUP BY day
         ), plays AS (
           SELECT (r.created_at AT TIME ZONE 'UTC')::date AS day,
                  COUNT(DISTINCT r.user_id)::int AS players, COUNT(*)::int AS finishes
           FROM puzzle_runs r JOIN users u ON u.id = r.user_id AND NOT u.is_tester
           WHERE r.created_at > now() - INTERVAL '15 days' GROUP BY 1
         ), joined AS (
           SELECT (created_at AT TIME ZONE 'UTC')::date AS day, COUNT(*)::int AS new_players
           FROM users WHERE created_at > now() - INTERVAL '15 days' AND NOT is_tester GROUP BY 1
         )
         SELECT d.day::text AS day, COALESCE(opens, 0) AS opens, COALESCE(starts, 0) AS starts,
                COALESCE(shares, 0) AS shares, COALESCE(players, 0) AS players,
                COALESCE(finishes, 0) AS finishes, COALESCE(new_players, 0) AS "newPlayers"
         FROM d LEFT JOIN opens USING (day) LEFT JOIN plays USING (day) LEFT JOIN joined USING (day)
         ORDER BY d.day DESC`,
      ),
      pool.query(
        `SELECT g.id AS "gameId", COALESCE(s.starts, 0) AS starts, COALESCE(f.finishes, 0) AS finishes, f."avgScore", f."avgSec"
         FROM unnest($1::text[]) AS g(id)
         LEFT JOIN (SELECT detail, SUM(count)::int AS starts FROM usage_daily
                    WHERE event = 'game_start' AND day > CURRENT_DATE - 14 GROUP BY detail) s ON s.detail = g.id
         LEFT JOIN (SELECT game_id, COUNT(*)::int AS finishes, ROUND(AVG(score))::int AS "avgScore",
                           ROUND(AVG(duration_sec))::int AS "avgSec"
                    FROM puzzle_runs WHERE created_at > now() - INTERVAL '14 days' GROUP BY game_id) f ON f.game_id = g.id
         ORDER BY COALESCE(s.starts, 0) DESC, COALESCE(f.finishes, 0) DESC`,
        [[...GAME_IDS]],
      ),
      // players who joined 2-15 days ago: did they finish a puzzle, and did they come back the next day?
      pool.query(
        `SELECT COUNT(*)::int AS joined,
                COUNT(*) FILTER (WHERE EXISTS (SELECT 1 FROM puzzle_runs r WHERE r.user_id = u.id))::int AS played,
                COUNT(*) FILTER (WHERE EXISTS (
                  SELECT 1 FROM puzzle_runs r WHERE r.user_id = u.id
                    AND (r.created_at AT TIME ZONE 'UTC')::date = (u.created_at AT TIME ZONE 'UTC')::date + 1))::int AS "backNextDay",
                COUNT(*) FILTER (WHERE u.auth_provider <> 'anonymous')::int AS "signedUp"
         FROM users u
         WHERE NOT u.is_tester AND u.deleted_at IS NULL
           AND u.created_at BETWEEN now() - INTERVAL '15 days' AND now() - INTERVAL '2 days'`,
      ),
    ]);
    return c.json({ errors: errors.rows, days: days.rows, games: games.rows, newPlayers: funnel.rows[0] });
  });

  app.post('/v1/admin/errors/:fingerprint/resolve', requireAdminKey, async (c) => {
    await pool.query(`UPDATE app_errors SET resolved_at = now() WHERE fingerprint = $1`, [c.req.param('fingerprint')]);
    return c.json({ ok: true });
  });

  return app;
}

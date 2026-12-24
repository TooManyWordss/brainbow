import { Hono } from 'hono';
import type { PoolClient } from 'pg';
import { z } from 'zod';
import { pool } from '../db/pool.js';
import { GAMES } from '../shared/catalog.js';
import { boardGameIds, maxScoreFor, minPlaySeconds } from '../shared/ranks.js';
import { extractClientMeta, requireAuth } from './auth.js';
import { countUsage } from './telemetry.js';

const DATE_RE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const ACTIVE_GAMES = new Set(GAMES.map((g) => g.id));
/** Unfinished opens a player may collect in an hour. Real play is far below this. */
const MAX_STARTS_PER_HOUR = 200;

const startSchema = z.object({
  playId: z.string().uuid(),
  gameId: z.string().trim().min(1).max(32),
  playDate: z.string().regex(DATE_RE),
});

/**
 * Whether a finished play may count for Ranks, and with which score. Uses up the play's start, so it counts once.
 * The time that passed is measured by this server: from the start to the next puzzle this player opened, or to now.
 */
export async function verifyPlay(
  client: PoolClient,
  p: {
    userId: string;
    playId: string | undefined;
    playDate: string;
    gameId: string;
    level: number;
    score: number;
    durationSec: number;
  },
): Promise<number> {
  if (!p.playId) return 0;
  const res = await client.query<{ elapsed: string }>(
    `UPDATE play_starts s
     SET used_at = now()
     WHERE s.id = $1 AND s.user_id = $2 AND s.play_date = $3::date AND s.game_id = $4 AND s.used_at IS NULL
     RETURNING EXTRACT(EPOCH FROM (
       LEAST(now(), COALESCE(
         (SELECT MIN(n.started_at) FROM play_starts n WHERE n.user_id = s.user_id AND n.started_at > s.started_at),
         now()
       )) - s.started_at
     ))::text AS elapsed`,
    [p.playId, p.userId, p.playDate, p.gameId],
  );
  const row = res.rows[0];
  if (!row) return 0;
  if (!boardGameIds(p.playDate).has(p.gameId)) return 0;

  const elapsed = Number(row.elapsed);
  const least = minPlaySeconds(p.gameId, p.level);
  if (!(elapsed >= least)) return 0;
  if (p.durationSec < Math.floor(least)) return 0;
  // the start can reach the server a moment late, so a claimed time may be a little longer than ours, never much
  if (p.durationSec > elapsed + 90) return 0;
  return Math.min(p.score, maxScoreFor(p.gameId, p.level, p.durationSec));
}

export async function pruneOldPlayStarts(): Promise<void> {
  await pool.query(`DELETE FROM play_starts WHERE started_at < now() - INTERVAL '14 days'`);
  await pool.query(`DELETE FROM password_resets WHERE created_at < now() - INTERVAL '7 days'`);
}

export function createPlayRoutes(): Hono {
  const app = new Hono();

  // The app calls this the moment a puzzle is opened. No start, no rank points (the play still counts for the player).
  app.post('/v1/play/start', requireAuth, async (c) => {
    const userId = c.get('userId');
    const parsed = startSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) {
      return c.json({ error: 'validation_error', message: 'Invalid play' }, 400);
    }
    const { playId, gameId, playDate } = parsed.data;
    if (!ACTIVE_GAMES.has(gameId)) return c.json({ error: 'unknown_game', message: 'Unknown game' }, 400);
    // a day opens when it has begun somewhere on Earth
    if (playDate > new Date(Date.now() + 14 * 3600_000).toISOString().slice(0, 10)) {
      return c.json({ error: 'future_date', message: 'That day has not started yet' }, 400);
    }

    const res = await pool.query(
      `INSERT INTO play_starts (id, user_id, play_date, game_id)
       SELECT $1, $2, $3::date, $4
       WHERE (SELECT COUNT(*) FROM play_starts
              WHERE user_id = $2 AND started_at > now() - INTERVAL '1 hour') < $5
       ON CONFLICT (id) DO NOTHING`,
      [playId, userId, playDate, gameId, MAX_STARTS_PER_HOUR],
    );
    if (res.rowCount) await countUsage('game_start', gameId, extractClientMeta(c).platform);
    return c.json({ ok: true });
  });

  return app;
}

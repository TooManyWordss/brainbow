import { Hono } from 'hono';
import { pool } from '../db/pool.js';
import { cleanAvatar, type AvatarData } from '../shared/catalog.js';
import { optionalAuth } from './auth.js';

export interface LeaderboardRow {
  rank: number | null;
  userId: string;
  displayName: string;
  countryFlag: string;
  avatar: AvatarData;
  totalPoints: number;
  mindScore: number;
  totalSolved: number;
  streakCurrent: number;
  isPlus: boolean;
}

interface RawLbRow {
  rank?: number;
  user_id: string;
  display_name: string;
  country_flag: string;
  avatar_json: unknown;
  total_points: string;
  mind_score: number;
  total_solved: number;
  streak_current: number;
  is_plus: boolean;
  plus_expires_at?: Date | null;
}

function mapRow(r: RawLbRow, rank: number | null): LeaderboardRow {
  const effectivePlus = Boolean(
    r.is_plus && (!r.plus_expires_at || r.plus_expires_at.getTime() > Date.now()),
  );
  return {
    rank,
    userId: r.user_id,
    displayName: r.display_name,
    countryFlag: r.country_flag,
    avatar: cleanAvatar(r.avatar_json),
    totalPoints: Number(r.total_points),
    mindScore: r.mind_score,
    totalSolved: r.total_solved,
    streakCurrent: r.streak_current,
    isPlus: effectivePlus,
  };
}

interface CachedRows {
  rows: LeaderboardRow[];
  expiresAt: number;
}

const topListCache = new Map<string, CachedRows>();

function getLeaderboardCacheTtlMs(): number {
  if (process.env.LEADERBOARD_CACHE_TTL_MS != null) {
    const n = Number(process.env.LEADERBOARD_CACHE_TTL_MS);
    return Number.isFinite(n) && n > 0 ? n : 0;
  }
  return process.env.NODE_ENV === 'production' ? 15_000 : 0;
}

async function cachedTopRows(
  cacheKey: string,
  loader: () => Promise<LeaderboardRow[]>,
): Promise<LeaderboardRow[]> {
  const ttl = getLeaderboardCacheTtlMs();
  if (ttl <= 0) return loader();

  const now = Date.now();
  const hit = topListCache.get(cacheKey);
  if (hit && hit.expiresAt > now) {
    return hit.rows;
  }

  const rows = await loader();
  topListCache.set(cacheKey, { rows, expiresAt: now + ttl });
  if (topListCache.size > 200) {
    for (const [k, v] of topListCache) {
      if (v.expiresAt <= now) topListCache.delete(k);
    }
  }
  return rows;
}

export function createLeaderboardRoutes(): Hono {
  const app = new Hono();

  app.get('/v1/leaderboard', optionalAuth, async (c) => {
    const scopeParam = c.req.query('scope') ?? 'global';
    if (scopeParam !== 'global' && scopeParam !== 'country' && scopeParam !== 'weekly') {
      return c.json(
        { error: 'validation_error', message: 'scope must be global, country, or weekly' },
        400,
      );
    }

    const rawLimit = Number(c.req.query('limit') ?? '100');
    const limit = Number.isFinite(rawLimit)
      ? Math.max(1, Math.min(100, Math.floor(rawLimit)))
      : 100;

    const callerId = c.get('userId');

    if (scopeParam === 'global') {
      const rows = await cachedTopRows(`global:${limit}`, async () => {
        const topRes = await pool.query<RawLbRow>(
          `SELECT user_id, display_name, country_flag, avatar_json,
                  total_points::text, mind_score, total_solved, streak_current,
                  is_plus, plus_expires_at
           FROM profiles
           WHERE total_solved > 0
           ORDER BY total_points DESC, mind_score DESC, user_id ASC
           LIMIT $1`,
          [limit],
        );
        return topRes.rows.map((r, idx) => mapRow(r, idx + 1));
      });
      let me: LeaderboardRow | null = null;

      if (callerId) {
        const meProfRes = await pool.query<RawLbRow>(
          `SELECT user_id, display_name, country_flag, avatar_json,
                  total_points::text, mind_score, total_solved, streak_current,
                  is_plus, plus_expires_at
           FROM profiles
           WHERE user_id = $1`,
          [callerId],
        );
        const meProf = meProfRes.rows[0];
        if (meProf) {
          if (meProf.total_solved > 0) {
            const rankRes = await pool.query<{ ahead: number }>(
              `SELECT COUNT(*)::int AS ahead
               FROM profiles
               WHERE total_solved > 0
                 AND (
                   total_points > $1::bigint
                   OR (total_points = $1::bigint AND mind_score > $2)
                   OR (total_points = $1::bigint AND mind_score = $2 AND user_id < $3::uuid)
                 )`,
              [meProf.total_points, meProf.mind_score, meProf.user_id],
            );
            me = mapRow(meProf, (rankRes.rows[0]?.ahead ?? 0) + 1);
          } else {
            me = mapRow(meProf, null);
          }
        }
      }

      return c.json({ scope: 'global', rows, me });
    }

    if (scopeParam === 'country') {
      let country = c.req.query('country')?.trim() || '';
      let meProf: RawLbRow | undefined;

      if (callerId) {
        const meProfRes = await pool.query<RawLbRow>(
          `SELECT user_id, display_name, country_flag, avatar_json,
                  total_points::text, mind_score, total_solved, streak_current,
                  is_plus, plus_expires_at
           FROM profiles
           WHERE user_id = $1`,
          [callerId],
        );
        meProf = meProfRes.rows[0];
        if (!country && meProf) {
          country = meProf.country_flag;
        }
      }

      if (!country) {
        country = '🌐';
      }

      const rows = await cachedTopRows(`country:${country}:${limit}`, async () => {
        const topRes = await pool.query<RawLbRow>(
          `SELECT user_id, display_name, country_flag, avatar_json,
                  total_points::text, mind_score, total_solved, streak_current,
                  is_plus, plus_expires_at
           FROM profiles
           WHERE total_solved > 0 AND country_flag = $1
           ORDER BY total_points DESC, mind_score DESC, user_id ASC
           LIMIT $2`,
          [country, limit],
        );
        return topRes.rows.map((r, idx) => mapRow(r, idx + 1));
      });
      let me: LeaderboardRow | null = null;

      if (meProf) {
        if (meProf.total_solved > 0 && meProf.country_flag === country) {
          const rankRes = await pool.query<{ ahead: number }>(
            `SELECT COUNT(*)::int AS ahead
             FROM profiles
             WHERE total_solved > 0
               AND country_flag = $1
               AND (
                 total_points > $2::bigint
                 OR (total_points = $2::bigint AND mind_score > $3)
                 OR (total_points = $2::bigint AND mind_score = $3 AND user_id < $4::uuid)
               )`,
            [country, meProf.total_points, meProf.mind_score, meProf.user_id],
          );
          me = mapRow(meProf, (rankRes.rows[0]?.ahead ?? 0) + 1);
        } else {
          me = mapRow(meProf, null);
        }
      }

      return c.json({ scope: 'country', country, rows, me });
    }

    // Weekly scope: last 7 days aggregated from puzzle_runs
    const rows = await cachedTopRows(`weekly:${limit}`, async () => {
      const weeklyTopRes = await pool.query<RawLbRow>(
        `WITH weekly_scores AS (
           SELECT pr.user_id,
                  COALESCE(SUM(pr.points_awarded), 0)::bigint AS weekly_points,
                  COUNT(*) FILTER (WHERE pr.is_first_daily_solve)::int AS weekly_solved
           FROM puzzle_runs pr
           WHERE pr.created_at >= now() - INTERVAL '7 days'
           GROUP BY pr.user_id
           HAVING COALESCE(SUM(pr.points_awarded), 0) > 0
         )
         SELECT ROW_NUMBER() OVER (
                  ORDER BY ws.weekly_points DESC, p.mind_score DESC, ws.user_id ASC
                )::int AS rank,
                p.user_id, p.display_name, p.country_flag, p.avatar_json,
                ws.weekly_points::text AS total_points, p.mind_score,
                ws.weekly_solved AS total_solved, p.streak_current,
                p.is_plus, p.plus_expires_at
         FROM weekly_scores ws
         JOIN profiles p ON p.user_id = ws.user_id
         ORDER BY rank ASC
         LIMIT $1`,
        [limit],
      );
      return weeklyTopRes.rows.map((r) => mapRow(r, r.rank ?? null));
    });
    let me: LeaderboardRow | null = null;

    if (callerId) {
      const weeklyMeRes = await pool.query<RawLbRow>(
        `WITH weekly_scores AS (
           SELECT pr.user_id,
                  COALESCE(SUM(pr.points_awarded), 0)::bigint AS weekly_points,
                  COUNT(*) FILTER (WHERE pr.is_first_daily_solve)::int AS weekly_solved
           FROM puzzle_runs pr
           WHERE pr.created_at >= now() - INTERVAL '7 days'
           GROUP BY pr.user_id
           HAVING COALESCE(SUM(pr.points_awarded), 0) > 0
         ),
         ranked AS (
           SELECT ROW_NUMBER() OVER (
                    ORDER BY ws.weekly_points DESC, p.mind_score DESC, ws.user_id ASC
                  )::int AS rank,
                  p.user_id, p.display_name, p.country_flag, p.avatar_json,
                  ws.weekly_points::text AS total_points, p.mind_score,
                  ws.weekly_solved AS total_solved, p.streak_current,
                  p.is_plus, p.plus_expires_at
           FROM weekly_scores ws
           JOIN profiles p ON p.user_id = ws.user_id
         )
         SELECT * FROM ranked WHERE user_id = $1`,
        [callerId],
      );

      if (weeklyMeRes.rows[0]) {
        me = mapRow(weeklyMeRes.rows[0], weeklyMeRes.rows[0].rank ?? null);
      } else {
        const fallbackRes = await pool.query<RawLbRow>(
          `SELECT user_id, display_name, country_flag, avatar_json,
                  '0' AS total_points, mind_score, 0 AS total_solved,
                  streak_current, is_plus, plus_expires_at
           FROM profiles
           WHERE user_id = $1`,
          [callerId],
        );
        if (fallbackRes.rows[0]) {
          me = mapRow(fallbackRes.rows[0], null);
        }
      }
    }

    return c.json({ scope: 'weekly', rows, me });
  });

  return app;
}

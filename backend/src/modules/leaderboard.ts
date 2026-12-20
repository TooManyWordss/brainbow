import { Hono } from 'hono';
import { pool } from '../db/pool.js';
import { FLAGS, cleanAvatar, type AvatarData } from '../shared/catalog.js';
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

const MAX_LIMIT = 100;
const MAX_CACHE_ENTRIES = 200;
const WEEKLY_SNAPSHOT_LIMIT = 2_000;
const REGIONAL_FLAG_RE = /^[\u{1F1E6}-\u{1F1FF}]{2}$/u;
const ISO2_RE = /^[A-Za-z]{2}$/;

function iso2ToFlagEmoji(code: string): string {
  const upper = code.toUpperCase();
  return String.fromCodePoint(
    0x1f1e6 + (upper.charCodeAt(0) - 65),
    0x1f1e6 + (upper.charCodeAt(1) - 65),
  );
}

/**
 * Validates and canonicalizes a country query parameter before it can ever be used as a cache key.
 * Accepts known catalog flags (including '🌐'), valid 2-character Unicode regional flag emojis,
 * or 2-letter ISO-3166 alpha-2 codes (converted to their flag emoji to match profiles.country_flag).
 */
function normalizeCountryParam(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (FLAGS.has(trimmed)) return trimmed;
  if (REGIONAL_FLAG_RE.test(trimmed)) return trimmed;
  if (ISO2_RE.test(trimmed)) return iso2ToFlagEmoji(trimmed);
  return null;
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

interface WeeklySnapshot {
  topRows: LeaderboardRow[];
  byUserId: Map<string, LeaderboardRow>;
  truncated: boolean;
  expiresAt: number;
}

const topListCache = new Map<string, CachedRows>();
const inFlightTop = new Map<string, Promise<LeaderboardRow[]>>();

let weeklySnapshotCache: WeeklySnapshot | null = null;
let inFlightWeekly: Promise<WeeklySnapshot> | null = null;

function getLeaderboardCacheTtlMs(): number {
  if (process.env.LEADERBOARD_CACHE_TTL_MS != null) {
    const n = Number(process.env.LEADERBOARD_CACHE_TTL_MS);
    return Number.isFinite(n) && n > 0 ? n : 0;
  }
  return process.env.NODE_ENV === 'production' ? 15_000 : 0;
}

function setTopCacheLru(cacheKey: string, rows: LeaderboardRow[], expiresAt: number): void {
  topListCache.delete(cacheKey);
  topListCache.set(cacheKey, { rows, expiresAt });

  if (topListCache.size <= MAX_CACHE_ENTRIES) return;

  const now = Date.now();
  for (const [k, v] of topListCache) {
    if (v.expiresAt <= now) topListCache.delete(k);
  }
  while (topListCache.size > MAX_CACHE_ENTRIES) {
    const oldestKey = topListCache.keys().next().value;
    if (oldestKey === undefined) break;
    topListCache.delete(oldestKey);
  }
}

async function cachedTopRows(
  cacheKey: string,
  loader: () => Promise<LeaderboardRow[]>,
): Promise<LeaderboardRow[]> {
  const ttl = getLeaderboardCacheTtlMs();
  const now = Date.now();

  if (ttl > 0) {
    const hit = topListCache.get(cacheKey);
    if (hit && hit.expiresAt > now) {
      // Refresh LRU position
      topListCache.delete(cacheKey);
      topListCache.set(cacheKey, hit);
      return hit.rows;
    }
  }

  // Singleflight deduplication prevents cache stampedes under concurrent spikes
  const existingFlight = inFlightTop.get(cacheKey);
  if (existingFlight) {
    return existingFlight;
  }

  const pending = loader()
    .then((rows) => {
      if (ttl > 0) {
        setTopCacheLru(cacheKey, rows, Date.now() + ttl);
      }
      return rows;
    })
    .finally(() => {
      if (inFlightTop.get(cacheKey) === pending) {
        inFlightTop.delete(cacheKey);
      }
    });

  inFlightTop.set(cacheKey, pending);
  return pending;
}

async function getWeeklySnapshot(): Promise<WeeklySnapshot> {
  const ttl = getLeaderboardCacheTtlMs();
  const now = Date.now();

  if (ttl > 0 && weeklySnapshotCache && weeklySnapshotCache.expiresAt > now) {
    return weeklySnapshotCache;
  }

  if (inFlightWeekly) {
    return inFlightWeekly;
  }

  const pending = (async (): Promise<WeeklySnapshot> => {
    const weeklyRes = await pool.query<RawLbRow>(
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
      [WEEKLY_SNAPSHOT_LIMIT + 1],
    );

    const truncated = weeklyRes.rows.length > WEEKLY_SNAPSHOT_LIMIT;
    const rawRows = truncated ? weeklyRes.rows.slice(0, WEEKLY_SNAPSHOT_LIMIT) : weeklyRes.rows;
    const mapped = rawRows.map((r) => mapRow(r, r.rank ?? null));
    const byUserId = new Map<string, LeaderboardRow>();
    for (const row of mapped) {
      byUserId.set(row.userId, row);
    }

    const snapshot: WeeklySnapshot = {
      topRows: mapped.slice(0, MAX_LIMIT),
      byUserId,
      truncated,
      expiresAt: Date.now() + ttl,
    };

    if (ttl > 0) {
      weeklySnapshotCache = snapshot;
    }
    return snapshot;
  })().finally(() => {
    if (inFlightWeekly === pending) {
      inFlightWeekly = null;
    }
  });

  inFlightWeekly = pending;
  return pending;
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

    const rawLimit = Number(c.req.query('limit') ?? String(MAX_LIMIT));
    const limit = Number.isFinite(rawLimit)
      ? Math.max(1, Math.min(MAX_LIMIT, Math.floor(rawLimit)))
      : MAX_LIMIT;

    const callerId = c.get('userId');

    const applyCacheHeaders = (personalized: boolean): void => {
      c.header('Vary', 'Authorization');
      c.header(
        'Cache-Control',
        personalized ? 'private, max-age=10' : 'public, max-age=15, stale-while-revalidate=30',
      );
    };

    if (scopeParam === 'global') {
      // Canonical top-100 cache sliced to requested limit
      const topRows = await cachedTopRows('global', async () => {
        const topRes = await pool.query<RawLbRow>(
          `SELECT user_id, display_name, country_flag, avatar_json,
                  total_points::text, mind_score, total_solved, streak_current,
                  is_plus, plus_expires_at
           FROM profiles
           WHERE total_solved > 0
           ORDER BY total_points DESC, mind_score DESC, user_id ASC
           LIMIT $1`,
          [MAX_LIMIT],
        );
        return topRes.rows.map((r, idx) => mapRow(r, idx + 1));
      });
      const rows = topRows.slice(0, limit);
      let me: LeaderboardRow | null = null;

      if (callerId) {
        const cachedMe = topRows.find((r) => r.userId === callerId);
        if (cachedMe) {
          me = cachedMe;
        } else {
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
      }

      applyCacheHeaders(Boolean(callerId));
      return c.json({ scope: 'global', rows, me });
    }

    if (scopeParam === 'country') {
      const rawCountry = c.req.query('country')?.trim() || '';
      let country = '';
      if (rawCountry) {
        const normalized = normalizeCountryParam(rawCountry);
        if (!normalized) {
          return c.json(
            { error: 'validation_error', message: 'Invalid country filter' },
            400,
          );
        }
        country = normalized;
      }

      let meProf: RawLbRow | undefined;
      if (!country && callerId) {
        const meProfRes = await pool.query<RawLbRow>(
          `SELECT user_id, display_name, country_flag, avatar_json,
                  total_points::text, mind_score, total_solved, streak_current,
                  is_plus, plus_expires_at
           FROM profiles
           WHERE user_id = $1`,
          [callerId],
        );
        meProf = meProfRes.rows[0];
        if (meProf) {
          country = normalizeCountryParam(meProf.country_flag) ?? '🌐';
        }
      }

      if (!country) {
        country = '🌐';
      }

      const topRows = await cachedTopRows(`country:${country}`, async () => {
        const topRes = await pool.query<RawLbRow>(
          `SELECT user_id, display_name, country_flag, avatar_json,
                  total_points::text, mind_score, total_solved, streak_current,
                  is_plus, plus_expires_at
           FROM profiles
           WHERE total_solved > 0 AND country_flag = $1
           ORDER BY total_points DESC, mind_score DESC, user_id ASC
           LIMIT $2`,
          [country, MAX_LIMIT],
        );
        return topRes.rows.map((r, idx) => mapRow(r, idx + 1));
      });
      const rows = topRows.slice(0, limit);
      let me: LeaderboardRow | null = null;

      if (callerId) {
        const cachedMe = topRows.find((r) => r.userId === callerId);
        if (cachedMe) {
          me = cachedMe;
        } else {
          if (!meProf) {
            const meProfRes = await pool.query<RawLbRow>(
              `SELECT user_id, display_name, country_flag, avatar_json,
                      total_points::text, mind_score, total_solved, streak_current,
                      is_plus, plus_expires_at
               FROM profiles
               WHERE user_id = $1`,
              [callerId],
            );
            meProf = meProfRes.rows[0];
          }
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
        }
      }

      applyCacheHeaders(Boolean(callerId));
      return c.json({ scope: 'country', country, rows, me });
    }

    // Weekly scope: 7-day ranked snapshot cached with singleflight
    const snapshot = await getWeeklySnapshot();
    const rows = snapshot.topRows.slice(0, limit);
    let me: LeaderboardRow | null = null;

    if (callerId) {
      const cachedMe = snapshot.byUserId.get(callerId);
      if (cachedMe) {
        me = cachedMe;
      } else if (snapshot.truncated) {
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
      } else {
        // Snapshot contains all active weekly players, so caller has 0 weekly points; skip 7-day CTE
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

    applyCacheHeaders(Boolean(callerId));
    return c.json({ scope: 'weekly', rows, me });
  });

  return app;
}

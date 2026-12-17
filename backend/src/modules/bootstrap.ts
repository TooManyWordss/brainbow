import { Hono } from 'hono';
import type { Pool, PoolClient } from 'pg';
import { pool } from '../db/pool.js';
import { cleanAvatar, type AvatarData } from '../shared/catalog.js';
import { requireAuth } from './auth.js';

export const TIME_SENTINEL_GAME_ID = '_time';

export interface IntelPerfEntry {
  level: number;
  weightedSum: number;
  weightedCount: number;
  avgAcc: number | null;
}

export interface BootstrapProfile {
  displayName: string;
  countryFlag: string;
  avatar: AvatarData;
  mindScore: number;
  totalPoints: number;
  totalSolved: number;
  streakBest: number;
  isPlus: boolean;
  plusPlan: 'monthly' | 'annual' | null;
  plusExpiresAt: string | null;
}

export interface BootstrapState {
  userId: string;
  profile: BootstrapProfile;
  coins: number;
  owned: {
    f: string[];
    a: string[];
    b: number[];
    i: string[];
  };
  xp: Record<string, number>;
  intelPerf: Record<string, IntelPerfEntry>;
  selfEval: Record<string, number> | null;
  days: Record<string, Record<string, number>>;
  time: Record<string, number>;
  hist: Record<string, { n: number; t: number }>;
  best: Record<string, number>;
  solved: number;
  streakN: number;
  streakLast: string;
  today: { d: string; ids: string[] };
  paidReplays: Record<string, Record<string, number>>;
}

function getTodayDateInTimezone(tz: string): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date());
    const y = parts.find((p) => p.type === 'year')?.value;
    const m = parts.find((p) => p.type === 'month')?.value;
    const d = parts.find((p) => p.type === 'day')?.value;
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch {
    // Fallback to UTC if timezone string is invalid
  }
  return new Date().toISOString().slice(0, 10);
}

export async function buildBootstrapState(
  db: Pool | PoolClient,
  userId: string,
): Promise<BootstrapState | null> {
  const userProfileRes = await db.query<{
    id: string;
    timezone: string;
    coin_balance: number;
    display_name: string;
    country_flag: string;
    avatar_json: unknown;
    mind_score: number;
    total_points: string;
    total_solved: number;
    streak_current: number;
    streak_best: number;
    streak_last_date: string | null;
    is_plus: boolean;
    plus_plan: 'monthly' | 'annual' | null;
    plus_expires_at: Date | null;
  }>(
    `SELECT u.id, u.timezone, u.coin_balance,
            p.display_name, p.country_flag, p.avatar_json,
            p.mind_score, p.total_points::text, p.total_solved,
            p.streak_current, p.streak_best, p.streak_last_date,
            p.is_plus, p.plus_plan, p.plus_expires_at
     FROM users u
     JOIN profiles p ON p.user_id = u.id
     WHERE u.id = $1 AND u.deleted_at IS NULL`,
    [userId],
  );

  const row = userProfileRes.rows[0];
  if (!row) return null;

  const plusExpiresIso = row.plus_expires_at ? row.plus_expires_at.toISOString() : null;
  const effectiveIsPlus = Boolean(
    row.is_plus && (!row.plus_expires_at || row.plus_expires_at.getTime() > Date.now()),
  );

  const isPool = 'totalCount' in db;

  const qInv = () =>
    db.query<{ item_key: string }>(
      `SELECT item_key FROM user_inventory WHERE user_id = $1 ORDER BY item_key ASC`,
      [userId],
    );
  const qIntel = () =>
    db.query<{
      intel_key: string;
      xp: string;
      weighted_score_sum: string;
      weighted_score_count: string;
      level: number;
      self_eval_score: number | null;
    }>(
      `SELECT intel_key, xp::text, weighted_score_sum::text, weighted_score_count::text,
              level, self_eval_score
       FROM user_intel_xp
       WHERE user_id = $1`,
      [userId],
    );
  const qRecentDaily = () =>
    db.query<{
      play_date: string;
      game_id: string;
      best_score: number;
      paid_replays: number;
      total_duration_sec: number;
    }>(
      `SELECT play_date, game_id, best_score, paid_replays, total_duration_sec
       FROM daily_progress
       WHERE user_id = $1 AND play_date >= (CURRENT_DATE - INTERVAL '90 days')
       ORDER BY play_date DESC, game_id ASC`,
      [userId],
    );
  const qBest = () =>
    db.query<{ game_id: string; best_score: number }>(
      `SELECT game_id, MAX(best_score)::int AS best_score
       FROM daily_progress
       WHERE user_id = $1 AND game_id <> $2
       GROUP BY game_id`,
      [userId, TIME_SENTINEL_GAME_ID],
    );
  const qHist = () =>
    db.query<{ game_id: string; n: number; t: number }>(
      `SELECT game_id, COUNT(*)::int AS n, COALESCE(SUM(duration_sec), 0)::int AS t
       FROM puzzle_runs
       WHERE user_id = $1
       GROUP BY game_id`,
      [userId],
    );

  const [invRes, intelRes, recentDailyRes, bestRes, histRes] = isPool
    ? await Promise.all([qInv(), qIntel(), qRecentDaily(), qBest(), qHist()])
    : [await qInv(), await qIntel(), await qRecentDaily(), await qBest(), await qHist()];

  const ownedI: string[] = [];
  const ownedB: number[] = [];
  for (const r of invRes.rows) {
    ownedI.push(r.item_key);
    if (r.item_key.startsWith('bg:')) {
      const idx = Number(r.item_key.slice(3));
      if (Number.isInteger(idx)) ownedB.push(idx);
    }
  }
  if (!ownedB.includes(0)) ownedB.unshift(0);

  const xp: Record<string, number> = {};
  const intelPerf: Record<string, IntelPerfEntry> = {};
  const selfEvalMap: Record<string, number> = {};
  let hasSelfEval = false;

  for (const r of intelRes.rows) {
    const xpVal = Number(r.xp);
    const wSum = Number(r.weighted_score_sum);
    const wCnt = Number(r.weighted_score_count);
    if (xpVal > 0 || wCnt > 0) {
      xp[r.intel_key] = xpVal;
      intelPerf[r.intel_key] = {
        level: r.level,
        weightedSum: wSum,
        weightedCount: wCnt,
        avgAcc: wCnt > 0 ? Math.round(Math.min(100, wSum / wCnt) * 100) / 100 : null,
      };
    }
    if (r.self_eval_score !== null) {
      selfEvalMap[r.intel_key] = r.self_eval_score;
      hasSelfEval = true;
    }
  }

  const days: Record<string, Record<string, number>> = {};
  const time: Record<string, number> = {};
  const paidReplays: Record<string, Record<string, number>> = {};

  for (const r of recentDailyRes.rows) {
    const d = r.play_date;
    if (r.total_duration_sec > 0) {
      time[d] = (time[d] ?? 0) + r.total_duration_sec;
    }
    if (r.game_id === TIME_SENTINEL_GAME_ID) continue;

    if (!days[d]) days[d] = {};
    days[d]![r.game_id] = r.best_score;

    if (r.paid_replays > 0) {
      if (!paidReplays[d]) paidReplays[d] = {};
      paidReplays[d]![r.game_id] = r.paid_replays;
    }
  }

  const best: Record<string, number> = {};
  for (const r of bestRes.rows) {
    best[r.game_id] = r.best_score;
  }

  const hist: Record<string, { n: number; t: number }> = {};
  for (const r of histRes.rows) {
    hist[r.game_id] = { n: r.n, t: r.t };
  }

  const todayKey = getTodayDateInTimezone(row.timezone);
  const todayIds = days[todayKey] ? Object.keys(days[todayKey]!) : [];

  return {
    userId: row.id,
    profile: {
      displayName: row.display_name,
      countryFlag: row.country_flag,
      avatar: cleanAvatar(row.avatar_json),
      mindScore: row.mind_score,
      totalPoints: Number(row.total_points),
      totalSolved: row.total_solved,
      streakBest: row.streak_best,
      isPlus: effectiveIsPlus,
      plusPlan: row.plus_plan,
      plusExpiresAt: plusExpiresIso,
    },
    coins: row.coin_balance,
    owned: {
      f: [],
      a: [],
      b: ownedB,
      i: ownedI,
    },
    xp,
    intelPerf,
    selfEval: hasSelfEval ? selfEvalMap : null,
    days,
    time,
    hist,
    best,
    solved: row.total_solved,
    streakN: row.streak_current,
    streakLast: row.streak_last_date ?? '',
    today: { d: todayKey, ids: todayIds },
    paidReplays,
  };
}

export function createBootstrapRoutes(): Hono {
  const app = new Hono();

  app.get('/v1/me/bootstrap', requireAuth, async (c) => {
    const userId = c.get('userId');
    const state = await buildBootstrapState(pool, userId);
    if (!state) {
      return c.json({ error: 'not_found', message: 'User profile not found' }, 404);
    }
    return c.json(state);
  });

  app.get('/v1/me/archive', requireAuth, async (c) => {
    const userId = c.get('userId');
    const month = c.req.query('month') ?? '';
    const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(month);
    if (!match) {
      return c.json(
        { error: 'validation_error', message: 'month query param must be YYYY-MM' },
        400,
      );
    }

    const year = Number(match[1]);
    const mon = Number(match[2]);
    const startDate = `${match[1]}-${match[2]}-01`;
    const nextYear = mon === 12 ? year + 1 : year;
    const nextMon = mon === 12 ? 1 : mon + 1;
    const endDate = `${String(nextYear).padStart(4, '0')}-${String(nextMon).padStart(2, '0')}-01`;

    const res = await pool.query<{
      play_date: string;
      game_id: string;
      best_score: number;
      paid_replays: number;
      total_duration_sec: number;
    }>(
      `SELECT play_date, game_id, best_score, paid_replays, total_duration_sec
       FROM daily_progress
       WHERE user_id = $1 AND play_date >= $2::date AND play_date < $3::date
       ORDER BY play_date ASC, game_id ASC`,
      [userId, startDate, endDate],
    );

    const days: Record<string, Record<string, number>> = {};
    const time: Record<string, number> = {};
    const paidReplays: Record<string, Record<string, number>> = {};

    for (const r of res.rows) {
      const d = r.play_date;
      if (r.total_duration_sec > 0) {
        time[d] = (time[d] ?? 0) + r.total_duration_sec;
      }
      if (r.game_id === TIME_SENTINEL_GAME_ID) continue;

      if (!days[d]) days[d] = {};
      days[d]![r.game_id] = r.best_score;

      if (r.paid_replays > 0) {
        if (!paidReplays[d]) paidReplays[d] = {};
        paidReplays[d]![r.game_id] = r.paid_replays;
      }
    }

    return c.json({ month, days, time, paidReplays });
  });

  return app;
}

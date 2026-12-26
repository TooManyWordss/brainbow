import { Hono } from 'hono';
import type { Pool, PoolClient } from 'pg';
import { pool } from '../db/pool.js';
import { cleanAvatar, type AvatarData } from '../shared/catalog.js';
import { extractClientMeta, requireAuth, type ClientPlatform } from './auth.js';

export const FREE_ARCHIVE_WINDOW_DAYS = 7;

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
  /** private to the player: never part of a Ranks row */
  gender: 'female' | 'male' | 'unsaid' | null;
  avatar: AvatarData;
  mindScore: number;
  totalPoints: number;
  totalSolved: number;
  streakBest: number;
  isPlus: boolean;
  plusPlan: 'monthly' | 'annual' | null;
  plusExpiresAt: string | null;
  /** points that count for Ranks: only plays the server saw start */
  rankPoints: number;
  /** testers (and players hidden by an admin) never appear on Ranks */
  rankHidden: boolean;
}

export interface BootstrapState {
  userId: string;
  authProvider: 'anonymous' | 'apple' | 'google' | 'email';
  email: string | null;
  /** may use the free demo purchases (switched on in /admin) */
  isTester: boolean;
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
  streakFreezes: number;
  frozenDates: string[];
  today: { d: string; ids: string[] };
  paidReplays: Record<string, Record<string, number>>;
}

function addDaysUtc(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d! + deltaDays));
  return dt.toISOString().slice(0, 10);
}

export async function ensureMonthlyPlusFreezeRefill(
  db: Pool | PoolClient,
  userId: string,
  isPlus: boolean,
  nowMs: number = Date.now(),
): Promise<boolean> {
  if (!isPlus) return false;
  const currentMonth = new Date(nowMs).toISOString().slice(0, 7);
  const res = await db.query(
    `UPDATE users
     SET streak_freezes = GREATEST(streak_freezes, 2),
         streak_freeze_refill_month = $2,
         updated_at = now()
     WHERE id = $1
       AND deleted_at IS NULL
       AND (streak_freeze_refill_month IS NULL OR streak_freeze_refill_month <> $2)`,
    [userId, currentMonth],
  );
  return (res.rowCount ?? 0) > 0;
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
    auth_provider: 'anonymous' | 'apple' | 'google' | 'email';
    email: string | null;
    timezone: string;
    coin_balance: number;
    streak_freezes: number;
    streak_freeze_refill_month: string | null;
    display_name: string;
    country_flag: string;
    gender: 'female' | 'male' | 'unsaid' | null;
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
    is_tester: boolean;
    rank_points: string;
    rank_hidden: boolean;
  }>(
    // gender is read through to_jsonb so that everyone still loads if migration 007 has not run yet
    `SELECT u.id, u.auth_provider, u.email, u.timezone, u.coin_balance, u.is_tester,
            u.streak_freezes, u.streak_freeze_refill_month,
            p.display_name, p.country_flag, to_jsonb(p) ->> 'gender' AS gender, p.avatar_json,
            p.mind_score, p.total_points::text, p.total_solved,
            p.streak_current, p.streak_best, p.streak_last_date,
            p.is_plus, p.plus_plan, p.plus_expires_at, p.rank_points::text, p.rank_hidden
     FROM users u
     JOIN profiles p ON p.user_id = u.id
     WHERE u.id = $1 AND u.deleted_at IS NULL`,
    [userId],
  );

  const row = userProfileRes.rows[0];
  if (!row) return null;

  const nowMs = Date.now();
  const plusExpiresIso = row.plus_expires_at ? row.plus_expires_at.toISOString() : null;
  const effectiveIsPlus = Boolean(
    row.is_plus && (!row.plus_expires_at || row.plus_expires_at.getTime() > nowMs),
  );

  let streakFreezes = row.streak_freezes;
  const currentMonth = new Date(nowMs).toISOString().slice(0, 7);
  if (effectiveIsPlus && row.streak_freeze_refill_month !== currentMonth) {
    const refilled = await ensureMonthlyPlusFreezeRefill(db, userId, effectiveIsPlus, nowMs);
    if (refilled) {
      streakFreezes = Math.max(streakFreezes, 2);
    }
  }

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
  const qFrozen = () =>
    db.query<{ frozen_date: string }>(
      `SELECT frozen_date
       FROM streak_freeze_uses
       WHERE user_id = $1
       ORDER BY frozen_date DESC`,
      [userId],
    );

  const [invRes, intelRes, recentDailyRes, bestRes, histRes, frozenRes] = isPool
    ? await Promise.all([qInv(), qIntel(), qRecentDaily(), qBest(), qHist(), qFrozen()])
    : [
        await qInv(),
        await qIntel(),
        await qRecentDaily(),
        await qBest(),
        await qHist(),
        await qFrozen(),
      ];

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

  const frozenDates = frozenRes.rows.map((r) => r.frozen_date);
  const todayKey = getTodayDateInTimezone(row.timezone);
  const todayIds = days[todayKey] ? Object.keys(days[todayKey]!) : [];

  return {
    userId: row.id,
    authProvider: row.auth_provider,
    email: row.email,
    isTester: row.is_tester,
    profile: {
      displayName: row.display_name,
      countryFlag: row.country_flag,
      gender: row.gender,
      avatar: cleanAvatar(row.avatar_json),
      mindScore: row.mind_score,
      totalPoints: Number(row.total_points),
      totalSolved: row.total_solved,
      streakBest: row.streak_best,
      isPlus: effectiveIsPlus,
      plusPlan: row.plus_plan,
      plusExpiresAt: plusExpiresIso,
      rankPoints: Number(row.rank_points),
      rankHidden: row.rank_hidden,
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
    streakFreezes,
    frozenDates,
    today: { d: todayKey, ids: todayIds },
    paidReplays,
  };
}

export function createBootstrapRoutes(): Hono {
  const app = new Hono();

  app.get('/v1/me/bootstrap', requireAuth, async (c) => {
    const userId = c.get('userId');
    const { platform, hasExplicitPlatform, appVersion } = extractClientMeta(c);

    const updatedRes = await pool.query<{
      platform: ClientPlatform;
      app_version: string | null;
    }>(
      `UPDATE users
       SET last_seen_at = now(),
           platform = COALESCE($2, platform),
           app_version = COALESCE($3, app_version)
       WHERE id = $1 AND deleted_at IS NULL
       RETURNING platform, app_version`,
      [userId, hasExplicitPlatform ? platform : null, appVersion],
    );

    const resolvedPlatform = updatedRes.rows[0]?.platform ?? platform;
    const resolvedVersion = updatedRes.rows[0]?.app_version ?? appVersion;

    // Throttle bootstrap audit events to at most once per 30 minutes per user
    await pool.query(
      `INSERT INTO auth_events (user_id, event_type, platform, app_version, metadata)
       SELECT $1, 'bootstrap', $2, $3, '{}'::jsonb
       WHERE NOT EXISTS (
         SELECT 1 FROM auth_events
         WHERE user_id = $1
           AND event_type IN ('bootstrap', 'register_anon')
           AND created_at >= now() - INTERVAL '30 minutes'
       )`,
      [userId, resolvedPlatform, resolvedVersion],
    );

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
    const lastDayOfMonth = new Date(Date.UTC(year, mon, 0)).toISOString().slice(0, 10);

    const [userRes, res] = await Promise.all([
      pool.query<{
        timezone: string;
        is_plus: boolean;
        plus_expires_at: Date | null;
      }>(
        `SELECT u.timezone, p.is_plus, p.plus_expires_at
         FROM users u
         JOIN profiles p ON p.user_id = u.id
         WHERE u.id = $1 AND u.deleted_at IS NULL`,
        [userId],
      ),
      pool.query<{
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
      ),
    ]);

    const userRow = userRes.rows[0];
    const isPlus = Boolean(
      userRow?.is_plus &&
        (!userRow.plus_expires_at || userRow.plus_expires_at.getTime() > Date.now()),
    );
    const todayKey = getTodayDateInTimezone(userRow?.timezone ?? 'UTC');
    const cutoffDate = addDaysUtc(todayKey, -FREE_ARCHIVE_WINDOW_DAYS);
    const isOlderThan7Days = lastDayOfMonth < cutoffDate;
    const plusLocked = !isPlus && isOlderThan7Days;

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

    return c.json({
      month,
      days,
      time,
      paidReplays,
      plusLocked,
      freeWindowDays: FREE_ARCHIVE_WINDOW_DAYS,
    });
  });

  return app;
}

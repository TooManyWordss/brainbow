import { Hono } from 'hono';
import type { PoolClient } from 'pg';
import { z } from 'zod';
import { pool, withTransaction } from '../db/pool.js';
import {
  FLAGS,
  GAMES_BY_ID,
  HINT_COST,
  IORDER,
  cleanAvatar,
  computeIntelLevel,
  computeMindScore,
  computeRunRewards,
  dayDiff,
  gameIntels,
  parseCosmeticKey,
  starsFor,
  stripUnownedAvatar,
  xpGain,
  type IntelKey,
} from '../shared/catalog.js';
import { sanitizeDisplayName } from '../shared/names.js';
import { extractClientMeta, requireAuth } from './auth.js';
import { TIME_SENTINEL_GAME_ID, buildBootstrapState } from './bootstrap.js';
import { verifyPlay } from './plays.js';
import { countUsage } from './telemetry.js';

const DATE_RE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

function isValidCalendarDate(dateStr: string): boolean {
  if (!DATE_RE.test(dateStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

function utcDateFromMs(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

function addDaysUtc(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d! + deltaDays));
  return dt.toISOString().slice(0, 10);
}

function isFutureDate(playDate: string, nowMs: number): boolean {
  const maxAllowed = utcDateFromMs(nowMs + 14 * 3600_000);
  return playDate > maxAllowed;
}

function isTodayWithinStreakWindow(playDate: string, nowMs: number): boolean {
  const minToday = utcDateFromMs(nowMs - 14 * 3600_000);
  const maxToday = utcDateFromMs(nowMs + 14 * 3600_000);
  return playDate >= minToday && playDate <= maxToday;
}

const runCompletedSchema = z.object({
  id: z.string().max(128).optional(),
  type: z.literal('run_completed'),
  idempotencyKey: z.string().trim().min(1).max(128),
  gameId: z.string().trim().min(1).max(32),
  playDate: z.string().trim(),
  score: z.number().int().min(0).max(100),
  durationSec: z.number().int().min(0).max(7200).optional().default(0),
  hintsUsed: z.number().int().min(0).max(50).optional().default(0),
  puzzleId: z.string().trim().max(128).optional(),
  // the start this play belongs to (POST /v1/play/start); without it the play never reaches Ranks
  playId: z.string().uuid().optional().catch(undefined),
});

const hintSpentSchema = z
  .object({
    id: z.string().max(128).optional(),
    type: z.literal('hint_spent'),
    refId: z.string().trim().min(1).max(128).optional(),
    idempotencyKey: z.string().trim().min(1).max(128).optional(),
    gameId: z.string().trim().min(1).max(32).optional(),
    playDate: z.string().trim().optional(),
  })
  .refine((v) => Boolean(v.refId || v.idempotencyKey), {
    message: 'refId or idempotencyKey is required',
  });

const selfEvalScoresShape: Record<IntelKey, z.ZodNumber> = {
  linguistic: z.number().int().min(0).max(100),
  logical: z.number().int().min(0).max(100),
  interpersonal: z.number().int().min(0).max(100),
  intrapersonal: z.number().int().min(0).max(100),
  musical: z.number().int().min(0).max(100),
  spatial: z.number().int().min(0).max(100),
  naturalistic: z.number().int().min(0).max(100),
  kinaesthetic: z.number().int().min(0).max(100),
};

const selfEvalSchema = z.object({
  id: z.string().max(128).optional(),
  type: z.literal('self_eval'),
  scores: z.object(selfEvalScoresShape),
});

const profileUpdatedSchema = z.object({
  id: z.string().max(128).optional(),
  type: z.literal('profile_updated'),
  displayName: z.string().max(64).optional(),
  countryFlag: z.string().max(16).optional(),
  gender: z.enum(['female', 'male', 'unsaid']).optional(),
  avatar: z.record(z.unknown()).optional(),
});

const cosmeticBuySchema = z
  .object({
    id: z.string().max(128).optional(),
    type: z.literal('cosmetic_buy'),
    items: z.array(z.string().trim().min(3).max(64)).min(1).max(20).optional(),
    itemKey: z.string().trim().min(3).max(64).optional(),
    refId: z.string().trim().min(1).max(128).optional(),
    idempotencyKey: z.string().trim().min(1).max(128).optional(),
    equip: z.boolean().optional().default(true),
  })
  .refine((v) => Boolean((v.items && v.items.length > 0) || v.itemKey), {
    message: 'items or itemKey is required',
  });

const timeLoggedSchema = z.object({
  id: z.string().max(128).optional(),
  type: z.literal('time_logged'),
  playDate: z.string().trim(),
  seconds: z.number().min(0).max(86400),
});

const syncBatchSchema = z.object({
  events: z.array(z.record(z.unknown())).min(1).max(50),
});

export interface ProcessedEvent {
  index: number;
  id?: string;
  type: string;
  duplicate?: boolean;
  result?: Record<string, unknown>;
}

export interface RejectedEvent {
  index: number;
  id?: string;
  type: string;
  reason: string;
}

class EventRejectError extends Error {
  constructor(public readonly reason: string) {
    super(reason);
  }
}

async function handleRunCompleted(
  client: PoolClient,
  userId: string,
  ev: z.infer<typeof runCompletedSchema>,
  nowMs: number,
): Promise<{ duplicate?: boolean; result: Record<string, unknown> }> {
  const game = GAMES_BY_ID.get(ev.gameId);
  if (!game) throw new EventRejectError('unknown_game_id');

  if (!isValidCalendarDate(ev.playDate)) throw new EventRejectError('invalid_play_date');
  if (ev.playDate < '2020-01-01') throw new EventRejectError('play_date_too_old');
  if (isFutureDate(ev.playDate, nowMs)) throw new EventRejectError('future_play_date');

  // Idempotency check on puzzle_runs.idempotency_key
  const existingRunRes = await client.query<{
    id: string;
    user_id: string;
    points_awarded: number;
    gold_awarded: number;
    is_first_daily_solve: boolean;
    xp_awarded_json: Record<string, number>;
  }>(
    `SELECT id, user_id, points_awarded, gold_awarded, is_first_daily_solve, xp_awarded_json
     FROM puzzle_runs
     WHERE idempotency_key = $1`,
    [ev.idempotencyKey],
  );

  const existingRun = existingRunRes.rows[0];
  if (existingRun) {
    if (existingRun.user_id !== userId) {
      throw new EventRejectError('idempotency_key_conflict');
    }
    return {
      duplicate: true,
      result: {
        runId: existingRun.id,
        pointsDelta: existingRun.points_awarded,
        goldAwarded: existingRun.gold_awarded,
        isFirstSolve: existingRun.is_first_daily_solve,
        xpAwarded: existingRun.xp_awarded_json,
      },
    };
  }

  // Lock user + profile rows for atomic balance, streak & totals updates
  const upRes = await client.query<{
    coin_balance: number;
    streak_freezes: number;
    is_plus: boolean;
    plus_expires_at: Date | null;
    total_points: string;
    total_solved: number;
    streak_current: number;
    streak_best: number;
    streak_last_date: string | null;
  }>(
    `SELECT u.coin_balance, u.streak_freezes,
            p.is_plus, p.plus_expires_at,
            p.total_points::text, p.total_solved,
            p.streak_current, p.streak_best, p.streak_last_date
     FROM users u
     JOIN profiles p ON p.user_id = u.id
     WHERE u.id = $1
     FOR UPDATE`,
    [userId],
  );
  const up = upRes.rows[0];
  if (!up) throw new EventRejectError('user_not_found');

  const isPlus = Boolean(
    up.is_plus && (!up.plus_expires_at || up.plus_expires_at.getTime() > nowMs),
  );

  let dlv = dayDiff(ev.playDate, ev.gameId);
  let resolvedPuzzleId: string | null = ev.puzzleId ?? null;
  try {
    const dpRes = await client.query<{ level: number; puzzle_id: string }>(
      `SELECT level, puzzle_id FROM daily_puzzles WHERE play_date = $1 AND game_id = $2`,
      [ev.playDate, ev.gameId],
    );
    if (dpRes.rows[0]) {
      dlv = Number(dpRes.rows[0].level);
      if (!resolvedPuzzleId) resolvedPuzzleId = dpRes.rows[0].puzzle_id;
    }
  } catch {
    // Table may not exist before migration 005 in isolated test DBs
  }
  const stars = starsFor(ev.score);

  // Lock existing daily_progress row if present
  const dailyRes = await client.query<{
    best_score: number;
    paid_replays: number;
    rank_score: number;
  }>(
    `SELECT best_score, paid_replays, rank_score
     FROM daily_progress
     WHERE user_id = $1 AND play_date = $2::date AND game_id = $3
     FOR UPDATE`,
    [userId, ev.playDate, ev.gameId],
  );

  const existingDaily = dailyRes.rows[0] ?? null;

  // Enforce 7-day free archive window for brand-new unsolved archive dates
  const todayUtc = utcDateFromMs(nowMs);
  if (ev.playDate < addDaysUtc(todayUtc, -7) && !isPlus && existingDaily == null) {
    throw new EventRejectError('plus_required_archive');
  }

  const prevBestScore = existingDaily ? existingDaily.best_score : null;
  const paidReplays = existingDaily ? existingDaily.paid_replays : 0;

  const { isFirstSolve, pointsDelta, goldAwarded, consumedPaidReplay } = computeRunRewards({
    score: ev.score,
    dlv,
    isPlus,
    prevBestScore,
    paidReplays,
  });

  // Compute & apply authoritative XP deltas + weighted score stats
  const weights = gameIntels(game);
  const xpAwarded: Record<string, number> = {};

  for (const [k, weight] of Object.entries(weights)) {
    const intelKey = k as IntelKey;
    const w = weight ?? 0;
    if (w <= 0) continue;

    let xpDelta = 0;
    let sumDelta = 0;
    let countDelta = 0;

    if (isFirstSolve) {
      xpDelta = xpGain(ev.score, dlv, w);
      sumDelta = ev.score * w;
      countDelta = w;
    } else if (prevBestScore !== null && ev.score > prevBestScore) {
      xpDelta = Math.max(0, xpGain(ev.score, dlv, w) - xpGain(prevBestScore, dlv, w));
      sumDelta = (ev.score - prevBestScore) * w;
      countDelta = 0;
    }

    if (xpDelta > 0 || sumDelta > 0 || countDelta > 0) {
      const curIntelRes = await client.query<{
        xp: string;
        weighted_score_sum: string;
        weighted_score_count: string;
      }>(
        `SELECT xp::text, weighted_score_sum::text, weighted_score_count::text
         FROM user_intel_xp
         WHERE user_id = $1 AND intel_key = $2
         FOR UPDATE`,
        [userId, intelKey],
      );

      const curXp = curIntelRes.rows[0] ? Number(curIntelRes.rows[0].xp) : 0;
      const curSum = curIntelRes.rows[0] ? Number(curIntelRes.rows[0].weighted_score_sum) : 0;
      const curCnt = curIntelRes.rows[0] ? Number(curIntelRes.rows[0].weighted_score_count) : 0;

      const newXp = Math.round((curXp + xpDelta) * 100) / 100;
      const newSum = Math.round((curSum + sumDelta) * 100) / 100;
      const newCnt = Math.round((curCnt + countDelta) * 100) / 100;
      const newLevel = computeIntelLevel(newXp, newSum, newCnt);

      await client.query(
        `INSERT INTO user_intel_xp (
           user_id, intel_key, xp, weighted_score_sum, weighted_score_count, level, updated_at
         ) VALUES ($1, $2, $3, $4, $5, $6, now())
         ON CONFLICT (user_id, intel_key) DO UPDATE SET
           xp = EXCLUDED.xp,
           weighted_score_sum = EXCLUDED.weighted_score_sum,
           weighted_score_count = EXCLUDED.weighted_score_count,
           level = EXCLUDED.level,
           updated_at = now()`,
        [userId, intelKey, newXp, newSum, newCnt, newLevel],
      );
    }

    if (xpDelta > 0) {
      xpAwarded[intelKey] = xpDelta;
    }
  }

  // Recompute Mind Score from all 8 intelligences
  const allIntelRes = await client.query<{ intel_key: IntelKey; level: number }>(
    `SELECT intel_key, level FROM user_intel_xp WHERE user_id = $1`,
    [userId],
  );
  const levelsByIntel: Partial<Record<IntelKey, number>> = {};
  for (const r of allIntelRes.rows) {
    levelsByIntel[r.intel_key] = r.level;
  }
  const mindScore = computeMindScore(levelsByIntel);

  // Ranks only take plays this server saw start; the player's own totals above and below take every play
  const rankScore = await verifyPlay(client, {
    userId,
    playId: ev.playId,
    playDate: ev.playDate,
    gameId: ev.gameId,
    level: dlv,
    score: ev.score,
    durationSec: ev.durationSec,
  });
  const rankDelta = Math.max(0, rankScore - (existingDaily?.rank_score ?? 0));

  // Append puzzle_runs row
  const runInsertRes = await client.query<{ id: string }>(
    `INSERT INTO puzzle_runs (
       user_id, play_date, game_id, difficulty, score, stars,
       duration_sec, hints_used, is_first_daily_solve,
       points_awarded, gold_awarded, xp_awarded_json, idempotency_key, puzzle_id, rank_points
     ) VALUES ($1, $2::date, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::jsonb, $13, $14, $15)
     RETURNING id`,
    [
      userId,
      ev.playDate,
      ev.gameId,
      dlv,
      ev.score,
      stars,
      ev.durationSec,
      ev.hintsUsed,
      isFirstSolve,
      pointsDelta,
      goldAwarded,
      JSON.stringify(xpAwarded),
      ev.idempotencyKey,
      resolvedPuzzleId,
      rankDelta,
    ],
  );
  const runId = runInsertRes.rows[0]!.id;

  // Materialize daily_progress
  await client.query(
    `INSERT INTO daily_progress (
       user_id, play_date, game_id, best_score, best_stars,
       attempts, paid_replays, total_duration_sec, first_solved_at, updated_at, rank_score
     ) VALUES ($1, $2::date, $3, $4, $5, 1, 0, $6, now(), now(), $8)
     ON CONFLICT (user_id, play_date, game_id) DO UPDATE SET
       best_score = GREATEST(daily_progress.best_score, EXCLUDED.best_score),
       best_stars = GREATEST(daily_progress.best_stars, EXCLUDED.best_stars),
       attempts = daily_progress.attempts + 1,
       paid_replays = daily_progress.paid_replays + $7,
       total_duration_sec = daily_progress.total_duration_sec + EXCLUDED.total_duration_sec,
       rank_score = GREATEST(daily_progress.rank_score, EXCLUDED.rank_score),
       updated_at = now()`,
    [
      userId,
      ev.playDate,
      ev.gameId,
      ev.score,
      stars,
      ev.durationSec,
      consumedPaidReplay ? 1 : 0,
      rankScore,
    ],
  );

  // Streak update (only advances for today's date within +-14h UTC),
  // with server-authoritative Streak Freeze on a single missed day (2-day gap).
  let streakCurrent = up.streak_current;
  let streakBest = up.streak_best;
  let streakLastDate = up.streak_last_date;
  let usedStreakFreeze = false;
  let newStreakFreezes = up.streak_freezes;

  if (isTodayWithinStreakWindow(ev.playDate, nowMs)) {
    if (!streakLastDate || ev.playDate > streakLastDate) {
      const yesterday = addDaysUtc(ev.playDate, -1);
      const twoDaysAgo = addDaysUtc(ev.playDate, -2);

      if (streakLastDate === yesterday) {
        streakCurrent = streakCurrent + 1;
      } else if (streakLastDate === twoDaysAgo && streakCurrent > 0 && up.streak_freezes > 0) {
        newStreakFreezes = up.streak_freezes - 1;
        usedStreakFreeze = true;
        streakCurrent = streakCurrent + 1;
        await client.query(
          `INSERT INTO streak_freeze_uses (user_id, frozen_date)
           VALUES ($1, $2::date)
           ON CONFLICT (user_id, frozen_date) DO NOTHING`,
          [userId, yesterday],
        );
      } else {
        streakCurrent = 1;
      }
      streakLastDate = ev.playDate;
      streakBest = Math.max(streakBest, streakCurrent);
    }
  }

  // Wallet balance, streak freezes & last_seen_at update
  const newBalance = up.coin_balance + goldAwarded;
  await client.query(
    `UPDATE users
     SET coin_balance = $1,
         streak_freezes = $2,
         last_seen_at = now(),
         updated_at = now()
     WHERE id = $3`,
    [newBalance, newStreakFreezes, userId],
  );

  if (goldAwarded > 0) {
    await client.query(
      `INSERT INTO wallet_ledger (user_id, delta, balance_after, reason, ref_id, metadata)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb)`,
      [
        userId,
        goldAwarded,
        newBalance,
        isFirstSolve ? 'puzzle_reward' : 'replay_bonus',
        ev.idempotencyKey,
        JSON.stringify({ gameId: ev.gameId, playDate: ev.playDate, score: ev.score, dlv }),
      ],
    );
  }

  const newTotalPoints = Number(up.total_points) + pointsDelta;
  const newTotalSolved = up.total_solved + (isFirstSolve ? 1 : 0);

  await client.query(
    `UPDATE profiles
     SET total_points = $1,
         total_solved = $2,
         mind_score = $3,
         streak_current = $4,
         streak_best = $5,
         streak_last_date = $6::date,
         rank_points = rank_points + $8,
         updated_at = now()
     WHERE user_id = $7`,
    [
      newTotalPoints,
      newTotalSolved,
      mindScore,
      streakCurrent,
      streakBest,
      streakLastDate,
      userId,
      rankDelta,
    ],
  );

  return {
    result: {
      runId,
      difficulty: dlv,
      stars,
      isFirstSolve,
      pointsDelta,
      goldAwarded,
      xpAwarded,
      mindScore,
      usedStreakFreeze,
      ranked: rankScore > 0,
      rankDelta,
    },
  };
}

async function handleHintSpent(
  client: PoolClient,
  userId: string,
  ev: z.infer<typeof hintSpentSchema>,
): Promise<{ duplicate?: boolean; result: Record<string, unknown> }> {
  const refId = (ev.refId || ev.idempotencyKey)!;
  if (ev.gameId && !GAMES_BY_ID.has(ev.gameId)) {
    throw new EventRejectError('unknown_game_id');
  }

  const existing = await client.query<{ balance_after: number }>(
    `SELECT balance_after FROM wallet_ledger
     WHERE user_id = $1 AND reason = 'hint_spend' AND ref_id = $2`,
    [userId, refId],
  );
  if (existing.rows[0]) {
    return {
      duplicate: true,
      result: { cost: HINT_COST, balanceAfter: existing.rows[0].balance_after },
    };
  }

  const userRes = await client.query<{ coin_balance: number }>(
    `SELECT coin_balance FROM users WHERE id = $1 FOR UPDATE`,
    [userId],
  );
  const balance = userRes.rows[0]?.coin_balance;
  if (balance == null) throw new EventRejectError('user_not_found');
  if (balance < HINT_COST) throw new EventRejectError('insufficient_gold');

  const newBalance = balance - HINT_COST;
  await client.query(
    `UPDATE users SET coin_balance = $1, updated_at = now() WHERE id = $2`,
    [newBalance, userId],
  );

  await client.query(
    `INSERT INTO wallet_ledger (user_id, delta, balance_after, reason, ref_id, metadata)
     VALUES ($1, $2, $3, 'hint_spend', $4, $5::jsonb)`,
    [
      userId,
      -HINT_COST,
      newBalance,
      refId,
      JSON.stringify({ gameId: ev.gameId ?? null, playDate: ev.playDate ?? null }),
    ],
  );

  return {
    result: { cost: HINT_COST, balanceAfter: newBalance },
  };
}

async function handleSelfEval(
  client: PoolClient,
  userId: string,
  ev: z.infer<typeof selfEvalSchema>,
): Promise<{ result: Record<string, unknown> }> {
  for (const key of IORDER) {
    const score = ev.scores[key];
    await client.query(
      `INSERT INTO user_intel_xp (user_id, intel_key, self_eval_score, self_eval_at, updated_at)
       VALUES ($1, $2, $3, now(), now())
       ON CONFLICT (user_id, intel_key) DO UPDATE SET
         self_eval_score = EXCLUDED.self_eval_score,
         self_eval_at = now(),
         updated_at = now()`,
      [userId, key, score],
    );
  }
  return { result: { saved: true } };
}

async function handleProfileUpdated(
  client: PoolClient,
  userId: string,
  ev: z.infer<typeof profileUpdatedSchema>,
  nowMs: number,
): Promise<{ result: Record<string, unknown> }> {
  const profRes = await client.query<{
    display_name: string;
    country_flag: string;
    avatar_json: unknown;
    is_plus: boolean;
    plus_expires_at: Date | null;
  }>(
    `SELECT display_name, country_flag, avatar_json, is_plus, plus_expires_at
     FROM profiles
     WHERE user_id = $1
     FOR UPDATE`,
    [userId],
  );
  const prof = profRes.rows[0];
  if (!prof) throw new EventRejectError('profile_not_found');

  let displayName = prof.display_name;
  if (ev.displayName !== undefined) {
    const clean = sanitizeDisplayName(ev.displayName);
    if (!clean) throw new EventRejectError('invalid_display_name');
    displayName = clean;
  }

  let countryFlag = prof.country_flag;
  if (ev.countryFlag !== undefined) {
    const trimmed = ev.countryFlag.trim();
    if (!FLAGS.has(trimmed) && !/^[\u{1F1E6}-\u{1F1FF}]{2}$/u.test(trimmed)) {
      throw new EventRejectError('invalid_country_flag');
    }
    countryFlag = trimmed;
  }

  let avatar = cleanAvatar(prof.avatar_json);
  if (ev.avatar !== undefined) {
    const isPlus = Boolean(
      prof.is_plus && (!prof.plus_expires_at || prof.plus_expires_at.getTime() > nowMs),
    );
    const invRes = await client.query<{ item_key: string }>(
      `SELECT item_key FROM user_inventory WHERE user_id = $1`,
      [userId],
    );
    const ownedSet = new Set(invRes.rows.map((r) => r.item_key));
    avatar = stripUnownedAvatar(cleanAvatar(ev.avatar), ownedSet, isPlus);
  }

  await client.query(
    `UPDATE profiles
     SET display_name = $1,
         country_flag = $2,
         avatar_json = $3::jsonb,
         updated_at = now()
     WHERE user_id = $4`,
    [displayName, countryFlag, JSON.stringify(avatar), userId],
  );
  if (ev.gender !== undefined) {
    await client.query(`UPDATE profiles SET gender = $1 WHERE user_id = $2`, [ev.gender, userId]);
  }

  return { result: { displayName, countryFlag, avatar } };
}

async function handleCosmeticBuy(
  client: PoolClient,
  userId: string,
  ev: z.infer<typeof cosmeticBuySchema>,
): Promise<{ duplicate?: boolean; result: Record<string, unknown> }> {
  const rawItems = ev.items ?? (ev.itemKey ? [ev.itemKey] : []);
  const uniqueKeys = [...new Set(rawItems)];
  const parsedItems = uniqueKeys.map((k) => parseCosmeticKey(k));
  if (parsedItems.some((p) => p === null)) {
    throw new EventRejectError('invalid_cosmetic_item');
  }
  const validItems = parsedItems.filter((p): p is NonNullable<typeof p> => p !== null);

  const explicitRefId = ev.refId || ev.idempotencyKey;
  if (explicitRefId) {
    const existing = await client.query<{ balance_after: number; metadata: Record<string, unknown> }>(
      `SELECT balance_after, metadata FROM wallet_ledger
       WHERE user_id = $1 AND reason = 'cosmetic_buy' AND ref_id = $2`,
      [userId, explicitRefId],
    );
    if (existing.rows[0]) {
      return {
        duplicate: true,
        result: {
          balanceAfter: existing.rows[0].balance_after,
          items: validItems.map((i) => i.itemKey),
        },
      };
    }
  }

  const upRes = await client.query<{ coin_balance: number; avatar_json: unknown }>(
    `SELECT u.coin_balance, p.avatar_json
     FROM users u
     JOIN profiles p ON p.user_id = u.id
     WHERE u.id = $1
     FOR UPDATE`,
    [userId],
  );
  const up = upRes.rows[0];
  if (!up) throw new EventRejectError('user_not_found');

  const invRes = await client.query<{ item_key: string }>(
    `SELECT item_key FROM user_inventory WHERE user_id = $1`,
    [userId],
  );
  const ownedSet = new Set(invRes.rows.map((r) => r.item_key));

  const toPurchase = validItems.filter((item) => !ownedSet.has(item.itemKey));
  const totalCost = toPurchase.reduce((sum, item) => sum + item.price, 0);

  if (up.coin_balance < totalCost) {
    throw new EventRejectError('insufficient_gold');
  }

  let newBalance = up.coin_balance;
  if (totalCost > 0) {
    newBalance = up.coin_balance - totalCost;
    const refId =
      explicitRefId ||
      `cosmetic:${toPurchase
        .map((i) => i.itemKey)
        .sort()
        .join(',')}`;

    await client.query(
      `UPDATE users SET coin_balance = $1, updated_at = now() WHERE id = $2`,
      [newBalance, userId],
    );
    await client.query(
      `INSERT INTO wallet_ledger (user_id, delta, balance_after, reason, ref_id, metadata)
       VALUES ($1, $2, $3, 'cosmetic_buy', $4, $5::jsonb)`,
      [
        userId,
        -totalCost,
        newBalance,
        refId,
        JSON.stringify({ items: toPurchase.map((i) => i.itemKey) }),
      ],
    );
  }

  for (const item of toPurchase) {
    await client.query(
      `INSERT INTO user_inventory (user_id, item_key, acquired_via, price_paid)
       VALUES ($1, $2, 'gold', $3)
       ON CONFLICT (user_id, item_key) DO NOTHING`,
      [userId, item.itemKey, item.price],
    );
  }

  let updatedAvatar = cleanAvatar(up.avatar_json);
  if (ev.equip) {
    const patch: Record<string, unknown> = { ...updatedAvatar };
    for (const item of validItems) {
      patch[item.field] = item.value;
    }
    updatedAvatar = cleanAvatar(patch);
    await client.query(
      `UPDATE profiles SET avatar_json = $1::jsonb, updated_at = now() WHERE user_id = $2`,
      [JSON.stringify(updatedAvatar), userId],
    );
  }

  return {
    result: {
      purchased: toPurchase.map((i) => i.itemKey),
      totalCost,
      balanceAfter: newBalance,
      avatar: updatedAvatar,
    },
  };
}

async function handleTimeLogged(
  client: PoolClient,
  userId: string,
  ev: z.infer<typeof timeLoggedSchema>,
  nowMs: number,
): Promise<{ result: Record<string, unknown> }> {
  if (!isValidCalendarDate(ev.playDate)) throw new EventRejectError('invalid_play_date');
  if (isFutureDate(ev.playDate, nowMs)) throw new EventRejectError('future_play_date');

  const cappedSeconds = Math.min(1800, Math.max(0, Math.round(ev.seconds)));
  if (cappedSeconds > 0) {
    await client.query(
      `INSERT INTO daily_progress (
         user_id, play_date, game_id, best_score, best_stars,
         attempts, paid_replays, total_duration_sec, first_solved_at, updated_at
       ) VALUES ($1, $2::date, $3, 0, 1, 1, 0, $4, now(), now())
       ON CONFLICT (user_id, play_date, game_id) DO UPDATE SET
         total_duration_sec = LEAST(86400, daily_progress.total_duration_sec + EXCLUDED.total_duration_sec),
         updated_at = now()`,
      [userId, ev.playDate, TIME_SENTINEL_GAME_ID, cappedSeconds],
    );
  }

  return { result: { playDate: ev.playDate, secondsLogged: cappedSeconds } };
}

export function createSyncRoutes(): Hono {
  const app = new Hono();

  app.post('/v1/sync/events', requireAuth, async (c) => {
    const userId = c.get('userId');

    let rawBody: unknown;
    try {
      rawBody = await c.req.json();
    } catch {
      return c.json({ error: 'invalid_json', message: 'Malformed JSON body' }, 400);
    }

    const batch = syncBatchSchema.safeParse(rawBody);
    if (!batch.success) {
      return c.json(
        {
          error: 'validation_error',
          message: batch.error.issues[0]?.message ?? 'events must be an array of 1..50 items',
        },
        400,
      );
    }

    const nowMs = Date.now();

    const { processed, rejected } = await withTransaction(async (client) => {
      const processed: ProcessedEvent[] = [];
      const rejected: RejectedEvent[] = [];

      for (let i = 0; i < batch.data.events.length; i++) {
        const raw = batch.data.events[i]!;
        const evId = typeof raw.id === 'string' ? raw.id : undefined;
        const evType = typeof raw.type === 'string' ? raw.type : 'unknown';
        const spName = `sp_ev_${i}`;

        await client.query(`SAVEPOINT ${spName}`);
        try {
          if (evType === 'run_completed') {
            const p = runCompletedSchema.safeParse(raw);
            if (!p.success) throw new EventRejectError(p.error.issues[0]?.message ?? 'invalid_run');
            const out = await handleRunCompleted(client, userId, p.data, nowMs);
            processed.push({ index: i, id: evId, type: evType, ...out });
          } else if (evType === 'hint_spent') {
            const p = hintSpentSchema.safeParse(raw);
            if (!p.success) throw new EventRejectError(p.error.issues[0]?.message ?? 'invalid_hint');
            const out = await handleHintSpent(client, userId, p.data);
            processed.push({ index: i, id: evId, type: evType, ...out });
          } else if (evType === 'self_eval') {
            const p = selfEvalSchema.safeParse(raw);
            if (!p.success) throw new EventRejectError(p.error.issues[0]?.message ?? 'invalid_self_eval');
            const out = await handleSelfEval(client, userId, p.data);
            processed.push({ index: i, id: evId, type: evType, ...out });
          } else if (evType === 'profile_updated') {
            const p = profileUpdatedSchema.safeParse(raw);
            if (!p.success) throw new EventRejectError(p.error.issues[0]?.message ?? 'invalid_profile');
            const out = await handleProfileUpdated(client, userId, p.data, nowMs);
            processed.push({ index: i, id: evId, type: evType, ...out });
          } else if (evType === 'cosmetic_buy') {
            const p = cosmeticBuySchema.safeParse(raw);
            if (!p.success) throw new EventRejectError(p.error.issues[0]?.message ?? 'invalid_cosmetic_buy');
            const out = await handleCosmeticBuy(client, userId, p.data);
            processed.push({ index: i, id: evId, type: evType, ...out });
          } else if (evType === 'time_logged') {
            const p = timeLoggedSchema.safeParse(raw);
            if (!p.success) throw new EventRejectError(p.error.issues[0]?.message ?? 'invalid_time_logged');
            const out = await handleTimeLogged(client, userId, p.data, nowMs);
            processed.push({ index: i, id: evId, type: evType, ...out });
          } else {
            throw new EventRejectError('unknown_event_type');
          }

          await client.query(`RELEASE SAVEPOINT ${spName}`);
        } catch (err) {
          await client.query(`ROLLBACK TO SAVEPOINT ${spName}`);
          await client.query(`RELEASE SAVEPOINT ${spName}`);
          if (err instanceof EventRejectError) {
            rejected.push({ index: i, id: evId, type: evType, reason: err.reason });
          } else {
            throw err;
          }
        }
      }

      return { processed, rejected };
    });

    const finished = processed.filter((p) => p.type === 'run_completed' && !p.duplicate).length;
    if (finished > 0) await countUsage('game_finish', '', extractClientMeta(c).platform, finished);

    // Assemble read-only bootstrap state after COMMIT so FOR UPDATE locks are released immediately
    // and the 6 read queries can execute in parallel on the pool.
    const state = await buildBootstrapState(pool, userId);

    return c.json({ processed, rejected, state });
  });

  return app;
}

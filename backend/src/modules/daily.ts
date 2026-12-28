import { createHash, timingSafeEqual } from 'node:crypto';
import { Hono } from 'hono';
import { z } from 'zod';
import { pool } from '../db/pool.js';
import { SAME_LEVEL_FROM, GAMES, GAMES_BY_ID } from '../shared/catalog.js';
import { requireAdminKey, verifyAdminKey } from './admin.js';
import {
  GEN_VERSION,
  generateBestCandidate,
  pickBalancedDailyLevels,
  type GradeResult,
} from './daily-engine.js';

import { pruneLexiconMisses } from './dictionary.js';
import { pruneOldPlayStarts } from './plays.js';
import { pruneTelemetry } from './telemetry.js';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const DAILY_CACHE_TTL_MS = 60_000;
const DAILY_CACHE_MAX = 64;

interface StoredDailyRow {
  play_date: string;
  game_id: string;
  level: number;
  puzzle_id: string;
  seed: string;
  puzzle_json: Record<string, unknown>;
  gen_version: string;
  grade_json: GradeResult;
  fingerprint: string;
  item_keys: string[];
  status: 'draft' | 'live' | 'locked';
  updated_at: string;
}

interface DailyResponseBody {
  date: string;
  genVersion: string;
  puzzles: Record<
    string,
    {
      puzzleId: string;
      level: number;
      seed: string;
      puzzle: Record<string, unknown>;
      status: 'draft' | 'live' | 'locked';
      par: number | null;
    }
  >;
}

interface CachedDailyEntry {
  body: DailyResponseBody;
  etag: string;
  expiresAt: number;
}

const dailyCache = new Map<string, CachedDailyEntry>();
const inFlightDay = new Map<string, Promise<CachedDailyEntry>>();

function utcTodayStr(): string {
  return new Date().toISOString().slice(0, 10);
}

function addDaysIso(dateStr: string, delta: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d! + delta));
  return dt.toISOString().slice(0, 10);
}

function etagMatches(ifNoneMatch: string | undefined, etag: string): boolean {
  if (!ifNoneMatch) return false;
  if (ifNoneMatch.trim() === '*') return true;
  return ifNoneMatch
    .split(',')
    .map((part) => part.trim().replace(/^W\//i, ''))
    .includes(etag);
}

function invalidateDailyCache(dateStr?: string): void {
  if (dateStr) dailyCache.delete(dateStr);
  else dailyCache.clear();
}

function setDailyCache(dateStr: string, entry: CachedDailyEntry): void {
  dailyCache.delete(dateStr);
  dailyCache.set(dateStr, entry);
  if (dailyCache.size > DAILY_CACHE_MAX) {
    const oldest = dailyCache.keys().next().value;
    if (oldest) dailyCache.delete(oldest);
  }
}

function verifyCronOrAdmin(authHeader: string | undefined, adminHeader: string | undefined): boolean {
  if (verifyAdminKey(adminHeader) === 'ok') return true;
  const cronSecret = process.env.CRON_SECRET?.trim();
  if (!cronSecret || !authHeader) return false;
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match) return false;
  const a = Buffer.from(match[1]!.trim(), 'utf8');
  const b = Buffer.from(cronSecret, 'utf8');
  return a.length === b.length && timingSafeEqual(a, b);
}

async function loadRecentHistory(
  beforeDate: string,
  fpDays = 90,
  itemDays = 30,
): Promise<{
  fpByGame: Map<string, Set<string>>;
  keysByGame: Map<string, Set<string>>;
  nudgeByGameLv: Map<string, number>;
}> {
  const fpSince = addDaysIso(beforeDate, -fpDays);
  const itemSince = addDaysIso(beforeDate, -itemDays);

  const [histRes, calRes] = await Promise.all([
    pool.query<{
      game_id: string;
      play_date: string;
      fingerprint: string;
      item_keys: string[] | null;
    }>(
      `SELECT game_id, play_date, fingerprint, item_keys
       FROM daily_puzzles
       WHERE play_date >= $1 AND play_date < $2`,
      [fpSince, beforeDate],
    ),
    pool.query<{ game_id: string; level: number; band_nudge: number }>(
      `SELECT game_id, level, band_nudge FROM daily_calibration`,
    ),
  ]);

  const fpByGame = new Map<string, Set<string>>();
  const keysByGame = new Map<string, Set<string>>();
  const nudgeByGameLv = new Map<string, number>();

  for (const row of histRes.rows) {
    let fpSet = fpByGame.get(row.game_id);
    if (!fpSet) {
      fpSet = new Set<string>();
      fpByGame.set(row.game_id, fpSet);
    }
    fpSet.add(row.fingerprint);

    if (row.play_date >= itemSince && Array.isArray(row.item_keys)) {
      let keySet = keysByGame.get(row.game_id);
      if (!keySet) {
        keySet = new Set<string>();
        keysByGame.set(row.game_id, keySet);
      }
      for (const k of row.item_keys) keySet.add(k);
    }
  }

  for (const row of calRes.rows) {
    nudgeByGameLv.set(`${row.game_id}:${row.level}`, Number(row.band_nudge) || 0);
  }

  return { fpByGame, keysByGame, nudgeByGameLv };
}

export async function ensureDayPopulated(
  dateStr: string,
  opts: { defaultStatus?: 'draft' | 'live'; maxCandidates?: number } = {},
): Promise<StoredDailyRow[]> {
  const existingRes = await pool.query<StoredDailyRow>(
    `SELECT play_date, game_id, level, puzzle_id, seed, puzzle_json, gen_version,
            grade_json, fingerprint, item_keys, status, updated_at::text
     FROM daily_puzzles
     WHERE play_date = $1`,
    [dateStr],
  );

  const existingByGame = new Map<string, StoredDailyRow>();
  for (const row of existingRes.rows) {
    /* days stored ahead by an older generator are made again, so they follow today's rules */
    const stale = dateStr >= SAME_LEVEL_FROM && row.gen_version !== GEN_VERSION && row.status !== 'locked';
    if (!stale) existingByGame.set(row.game_id, row);
  }

  const missingGames = GAMES.filter((g) => !existingByGame.has(g.id));
  if (missingGames.length === 0) {
    return existingRes.rows;
  }

  const levels = pickBalancedDailyLevels(dateStr);
  const { fpByGame, keysByGame, nudgeByGameLv } = await loadRecentHistory(dateStr);
  const status = opts.defaultStatus ?? (dateStr <= addDaysIso(utcTodayStr(), 1) ? 'live' : 'draft');

  for (const g of missingGames) {
    const level = levels.get(g.id) ?? 1;
    const fpSet = fpByGame.get(g.id) ?? new Set<string>();
    const keySet = keysByGame.get(g.id) ?? new Set<string>();
    const bandNudge = nudgeByGameLv.get(`${g.id}:${level}`) ?? 0;

    const cand = generateBestCandidate({
      playDate: dateStr,
      gameId: g.id,
      level,
      recentFingerprints: fpSet,
      recentItemKeys: keySet,
      bandNudge,
      maxCandidates: opts.maxCandidates,
    });

    const ins = await pool.query<StoredDailyRow>(
      `INSERT INTO daily_puzzles (
         play_date, game_id, level, puzzle_id, seed, puzzle_json, gen_version,
         grade_json, fingerprint, item_keys, status, created_at, updated_at
       ) VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, $8::jsonb, $9, $10, $11, now(), now())
       ON CONFLICT (play_date, game_id) DO UPDATE SET
         level = EXCLUDED.level, puzzle_id = EXCLUDED.puzzle_id, seed = EXCLUDED.seed,
         puzzle_json = EXCLUDED.puzzle_json, gen_version = EXCLUDED.gen_version, grade_json = EXCLUDED.grade_json,
         fingerprint = EXCLUDED.fingerprint, item_keys = EXCLUDED.item_keys, updated_at = now()
       WHERE daily_puzzles.gen_version <> EXCLUDED.gen_version AND daily_puzzles.status <> 'locked'
       RETURNING play_date, game_id, level, puzzle_id, seed, puzzle_json, gen_version,
                 grade_json, fingerprint, item_keys, status, updated_at::text`,
      [
        dateStr,
        g.id,
        cand.level,
        cand.puzzleId,
        cand.seed,
        JSON.stringify(cand.puzzle),
        cand.genVersion,
        JSON.stringify(cand.grade),
        cand.fingerprint,
        cand.itemKeys,
        status,
      ],
    );

    if (ins.rows[0]) {
      existingByGame.set(g.id, ins.rows[0]);
      fpSet.add(cand.fingerprint);
      for (const k of cand.itemKeys) keySet.add(k);
    }
  }

  const finalRes = await pool.query<StoredDailyRow>(
    `SELECT play_date, game_id, level, puzzle_id, seed, puzzle_json, gen_version,
            grade_json, fingerprint, item_keys, status, updated_at::text
     FROM daily_puzzles
     WHERE play_date = $1`,
    [dateStr],
  );
  return finalRes.rows;
}

export async function refreshCalibrationStats(windowDays = 30): Promise<
  Array<{
    gameId: string;
    level: number;
    runCount: number;
    solveRate: number;
    medianSec: number;
    avgHints: number;
    flagged: boolean;
    flagReason: string;
    bandNudge: number;
  }>
> {
  const sinceDate = addDaysIso(utcTodayStr(), -windowDays);
  const res = await pool.query<{
    game_id: string;
    level: number;
    run_count: string;
    solve_rate: string;
    median_sec: string;
    avg_hints: string;
  }>(
    `SELECT r.game_id,
            COALESCE(dp.level, r.difficulty)::smallint AS level,
            COUNT(*)::text AS run_count,
            AVG(CASE WHEN r.score > 0 THEN 1.0 ELSE 0.0 END)::text AS solve_rate,
            PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY r.duration_sec)::text AS median_sec,
            AVG(r.hints_used)::text AS avg_hints
     FROM puzzle_runs r
     LEFT JOIN daily_puzzles dp ON dp.puzzle_id = r.puzzle_id
     WHERE r.play_date >= $1::date
     GROUP BY r.game_id, COALESCE(dp.level, r.difficulty)
     ORDER BY r.game_id, level`,
    [sinceDate],
  );

  // Group by game to detect inverted median times across difficulty levels
  const byGame = new Map<
    string,
    Array<{ level: number; runCount: number; solveRate: number; medianSec: number; avgHints: number }>
  >();

  for (const row of res.rows) {
    const item = {
      level: Number(row.level),
      runCount: Number(row.run_count),
      solveRate: Number(row.solve_rate),
      medianSec: Number(row.median_sec),
      avgHints: Number(row.avg_hints),
    };
    const arr = byGame.get(row.game_id) ?? [];
    arr.push(item);
    byGame.set(row.game_id, arr);
  }

  const out: Array<{
    gameId: string;
    level: number;
    runCount: number;
    solveRate: number;
    medianSec: number;
    avgHints: number;
    flagged: boolean;
    flagReason: string;
    bandNudge: number;
  }> = [];

  for (const [gameId, items] of byGame.entries()) {
    items.sort((a, b) => a.level - b.level);
    let prevMed = 0;
    for (const it of items) {
      let flagged = false;
      const reasons: string[] = [];
      let nudge = 0;

      if (it.runCount >= 10) {
        if (it.solveRate < 0.3) {
          flagged = true;
          reasons.push(`Low solve rate (${Math.round(it.solveRate * 100)}%)`);
          nudge = -8;
        } else if (it.level >= 2 && it.solveRate > 0.96 && it.avgHints < 0.1) {
          flagged = true;
          reasons.push(`Too easy for tier (${Math.round(it.solveRate * 100)}% solve)`);
          nudge = 6;
        }
        if (it.level > 0 && prevMed > 0 && it.medianSec > 0 && it.medianSec < prevMed * 0.85) {
          flagged = true;
          reasons.push(`Faster than lower tier (${Math.round(it.medianSec)}s vs ${Math.round(prevMed)}s)`);
          nudge = Math.max(nudge, 5);
        }
      }
      if (it.runCount >= 10 && it.medianSec > 0) prevMed = it.medianSec;

      await pool.query(
        `INSERT INTO daily_calibration (
           game_id, level, window_days, run_count, solve_rate, median_sec, avg_hints,
           flagged, flag_reason, band_nudge, updated_at
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, now())
         ON CONFLICT (game_id, level) DO UPDATE SET
           window_days = EXCLUDED.window_days,
           run_count = EXCLUDED.run_count,
           solve_rate = EXCLUDED.solve_rate,
           median_sec = EXCLUDED.median_sec,
           avg_hints = EXCLUDED.avg_hints,
           flagged = EXCLUDED.flagged,
           flag_reason = EXCLUDED.flag_reason,
           band_nudge = EXCLUDED.band_nudge,
           updated_at = now()`,
        [
          gameId,
          it.level,
          windowDays,
          it.runCount,
          it.solveRate,
          it.medianSec,
          it.avgHints,
          flagged,
          reasons.join('; '),
          nudge,
        ],
      );

      out.push({
        gameId,
        level: it.level,
        runCount: it.runCount,
        solveRate: it.solveRate,
        medianSec: it.medianSec,
        avgHints: it.avgHints,
        flagged,
        flagReason: reasons.join('; '),
        bandNudge: nudge,
      });
    }
  }

  return out;
}

export async function runNightlyDailyJob(opts: {
  daysAhead?: number;
  startDate?: string;
  maxCandidates?: number;
  /* games whose drafts are thrown away and made again, for when a generator has improved */
  remakeDrafts?: string[];
} = {}): Promise<{
  startDate: string;
  daysProcessed: number;
  promotedToLive: number;
  remadeDrafts: number;
  calibratedRows: number;
  durationMs: number;
}> {
  const t0 = Date.now();
  const today = opts.startDate ?? utcTodayStr();
  const daysAhead = Math.max(1, Math.min(30, opts.daysAhead ?? 14));
  const liveCutoff = addDaysIso(today, 1);

  // 1. Freeze tomorrow and today (draft -> live) so live puzzles never change
  const promoteRes = await pool.query(
    `UPDATE daily_puzzles
     SET status = 'live', updated_at = now()
     WHERE status = 'draft' AND play_date <= $1`,
    [liveCutoff],
  );

  // 2. Refresh calibration stats from real puzzle_runs before generating upcoming days
  const calibrated = await refreshCalibrationStats(30);

  // Only drafts players have not been able to open yet, counted from the real date whatever startDate says;
  // live and locked puzzles are never touched
  let remadeDrafts = 0;
  if (opts.remakeDrafts?.length) {
    const res = await pool.query(
      `DELETE FROM daily_puzzles WHERE status = 'draft' AND play_date > $1 AND play_date >= $2 AND play_date <= $3
       AND game_id = ANY($4)`,
      [addDaysIso(utcTodayStr(), 2), today, addDaysIso(today, daysAhead), opts.remakeDrafts],
    );
    remadeDrafts = res.rowCount ?? 0;
  }

  // 3. Populate today through today + daysAhead
  for (let i = 0; i <= daysAhead; i++) {
    const d = addDaysIso(today, i);
    const defaultStatus = d <= liveCutoff ? 'live' : 'draft';
    await ensureDayPopulated(d, {
      defaultStatus,
      maxCandidates: opts.maxCandidates,
    });
    invalidateDailyCache(d);
  }

  // 4. Housekeeping: old play starts, reset codes, crash reports, counts and one-off word misses
  await Promise.all([pruneOldPlayStarts(), pruneTelemetry(), pruneLexiconMisses()]).catch((err) =>
    console.error('[daily] cleanup failed:', err),
  );

  return {
    startDate: today,
    daysProcessed: daysAhead + 1,
    promotedToLive: promoteRes.rowCount ?? 0,
    remadeDrafts,
    calibratedRows: calibrated.length,
    durationMs: Date.now() - t0,
  };
}

async function getDailyEntry(dateStr: string): Promise<CachedDailyEntry> {
  const now = Date.now();
  const hit = dailyCache.get(dateStr);
  if (hit && hit.expiresAt > now) {
    return hit;
  }

  const inflight = inFlightDay.get(dateStr);
  if (inflight) return inflight;

  const p = (async () => {
    try {
      const rows = await ensureDayPopulated(dateStr);
      const puzzles: DailyResponseBody['puzzles'] = {};
      for (const row of rows) {
        puzzles[row.game_id] = {
          puzzleId: row.puzzle_id,
          level: Number(row.level),
          seed: row.seed,
          puzzle: row.puzzle_json,
          status: row.status,
          par: row.grade_json && typeof row.grade_json.par === 'number' ? row.grade_json.par : null,
        };
      }
      const body: DailyResponseBody = {
        date: dateStr,
        genVersion: GEN_VERSION,
        puzzles,
      };
      const hash = createHash('sha1').update(JSON.stringify(body)).digest('hex').slice(0, 16);
      const etag = `"daily-${dateStr}-${hash}"`;
      const isPast = dateStr < utcTodayStr();
      const entry: CachedDailyEntry = {
        body,
        etag,
        expiresAt: Date.now() + (isPast ? 15 * 60_000 : DAILY_CACHE_TTL_MS),
      };
      setDailyCache(dateStr, entry);
      return entry;
    } finally {
      inFlightDay.delete(dateStr);
    }
  })();

  inFlightDay.set(dateStr, p);
  return p;
}

const regenBodySchema = z
  .object({
    level: z.number().int().min(0).max(4).optional(),
    force: z.boolean().optional(),
  })
  .optional();

const lockBodySchema = z.object({
  locked: z.boolean(),
});

export function createDailyRoutes(): Hono {
  const app = new Hono();

  /* Public daily puzzle feed for a local calendar date (today, tomorrow prefetch, or archive) */
  app.get('/v1/daily/:date', async (c) => {
    const dateStr = c.req.param('date').trim();
    if (!DATE_RE.test(dateStr)) {
      return c.json({ error: 'invalid_date', message: 'Expected YYYY-MM-DD' }, 400);
    }

    const today = utcTodayStr();
    // Allow up to UTC+14 + tomorrow prefetch (+2 days), reject far future dates
    if (dateStr > addDaysIso(today, 2)) {
      return c.json({ error: 'date_in_future', message: 'Puzzles for that future date are not live yet' }, 403);
    }

    const entry = await getDailyEntry(dateStr);
    const isPast = dateStr < today;
    c.header('ETag', entry.etag);
    c.header(
      'Cache-Control',
      isPast ? 'public, max-age=86400, immutable' : 'public, max-age=300, stale-while-revalidate=600',
    );

    if (etagMatches(c.req.header('If-None-Match'), entry.etag)) {
      return c.body(null, 304);
    }
    return c.json(entry.body);
  });

  /* Nightly cron / manual generation trigger (accepts X-Admin-Key OR Authorization: Bearer CRON_SECRET) */
  app.post('/v1/admin/daily/generate', async (c) => {
    if (!verifyCronOrAdmin(c.req.header('Authorization'), c.req.header('X-Admin-Key'))) {
      return c.json({ error: 'unauthorized', message: 'Valid X-Admin-Key or CRON_SECRET required' }, 401);
    }
    const raw = await c.req.json().catch(() => ({}));
    const daysAhead =
      typeof raw?.daysAhead === 'number' && Number.isFinite(raw.daysAhead)
        ? Math.max(1, Math.min(30, Math.round(raw.daysAhead)))
        : 14;
    const startDate = typeof raw?.startDate === 'string' && DATE_RE.test(raw.startDate) ? raw.startDate : undefined;
    const remakeDrafts = Array.isArray(raw?.remakeDrafts)
      ? raw.remakeDrafts.filter((g: unknown): g is string => typeof g === 'string' && GAMES_BY_ID.has(g))
      : undefined;
    const report = await runNightlyDailyJob({ daysAhead, startDate, remakeDrafts });
    return c.json({ ok: true, ...report });
  });

  /* Admin preview of daily puzzles across a date range (default: today .. today + 14) */
  app.get('/v1/admin/daily', requireAdminKey, async (c) => {
    const today = utcTodayStr();
    const fromQ = c.req.query('from')?.trim();
    const toQ = c.req.query('to')?.trim();
    const from = fromQ && DATE_RE.test(fromQ) ? fromQ : today;
    const to = toQ && DATE_RE.test(toQ) ? toQ : addDaysIso(from, 13);

    const [puzRes, runRes, calRes] = await Promise.all([
      pool.query<StoredDailyRow>(
        `SELECT play_date, game_id, level, puzzle_id, seed, puzzle_json, gen_version,
                grade_json, fingerprint, item_keys, status, updated_at::text
         FROM daily_puzzles
         WHERE play_date >= $1 AND play_date <= $2
         ORDER BY play_date ASC, game_id ASC`,
        [from, to],
      ),
      pool.query<{
        puzzle_id: string;
        runs: string;
        solve_rate: string;
        avg_score: string;
        median_sec: string;
      }>(
        `SELECT puzzle_id,
                COUNT(*)::text AS runs,
                AVG(CASE WHEN score > 0 THEN 1.0 ELSE 0.0 END)::text AS solve_rate,
                AVG(score)::text AS avg_score,
                PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY duration_sec)::text AS median_sec
         FROM puzzle_runs
         WHERE puzzle_id IS NOT NULL AND play_date >= $1::date AND play_date <= $2::date
         GROUP BY puzzle_id`,
        [from, to],
      ),
      pool.query<{
        game_id: string;
        level: number;
        flagged: boolean;
        flag_reason: string;
        band_nudge: number;
      }>(`SELECT game_id, level, flagged, flag_reason, band_nudge FROM daily_calibration`),
    ]);

    const runMap = new Map(
      runRes.rows.map((r) => [
        r.puzzle_id,
        {
          runs: Number(r.runs),
          solveRate: Number(r.solve_rate),
          avgScore: Math.round(Number(r.avg_score)),
          medianSec: Math.round(Number(r.median_sec)),
        },
      ]),
    );
    const calMap = new Map(
      calRes.rows.map((r) => [
        `${r.game_id}:${r.level}`,
        { flagged: r.flagged, flagReason: r.flag_reason, bandNudge: Number(r.band_nudge) },
      ]),
    );

    const daysMap = new Map<string, Array<Record<string, unknown>>>();
    for (const row of puzRes.rows) {
      const list = daysMap.get(row.play_date) ?? [];
      const cal = calMap.get(`${row.game_id}:${row.level}`) ?? null;
      list.push({
        playDate: row.play_date,
        gameId: row.game_id,
        gameName: GAMES_BY_ID.get(row.game_id)?.name ?? row.game_id,
        level: Number(row.level),
        puzzleId: row.puzzle_id,
        status: row.status,
        grade: row.grade_json,
        fingerprint: row.fingerprint,
        stats: runMap.get(row.puzzle_id) ?? null,
        calibration: cal,
        updatedAt: row.updated_at,
      });
      daysMap.set(row.play_date, list);
    }

    const days = Array.from(daysMap.entries()).map(([date, puzzles]) => ({ date, puzzles }));
    return c.json({ from, to, totalPuzzles: puzRes.rows.length, days });
  });

  /* Admin regenerate one puzzle (avoids previous fingerprint; blocks locked unless force: true) */
  app.post('/v1/admin/daily/:date/:gameId/regenerate', requireAdminKey, async (c) => {
    const dateStr = c.req.param('date').trim();
    const gameId = c.req.param('gameId').trim();
    if (!DATE_RE.test(dateStr)) return c.json({ error: 'invalid_date' }, 400);
    if (!GAMES.some((g) => g.id === gameId)) return c.json({ error: 'unknown_game' }, 400);

    const rawBody = await c.req.json().catch(() => ({}));
    const parsed = regenBodySchema.safeParse(rawBody);
    const force = Boolean(parsed.success && parsed.data?.force);

    const curRes = await pool.query<StoredDailyRow>(
      `SELECT play_date, game_id, level, puzzle_id, seed, puzzle_json, gen_version,
              grade_json, fingerprint, item_keys, status, updated_at::text
       FROM daily_puzzles
       WHERE play_date = $1 AND game_id = $2`,
      [dateStr, gameId],
    );
    const current = curRes.rows[0] ?? null;

    if (current && current.status === 'locked' && !force) {
      return c.json(
        { error: 'puzzle_locked', message: 'Puzzle is locked. Unlock or pass force:true to regenerate.' },
        409,
      );
    }
    if (current && current.status === 'live' && !force) {
      return c.json(
        { error: 'puzzle_live', message: 'Live puzzle is frozen. Pass force:true to override.' },
        409,
      );
    }

    const level =
      parsed.success && parsed.data?.level != null
        ? parsed.data.level
        : current
          ? Number(current.level)
          : pickBalancedDailyLevels(dateStr).get(gameId) ?? 1;

    const { fpByGame, keysByGame, nudgeByGameLv } = await loadRecentHistory(dateStr);
    const fpSet = fpByGame.get(gameId) ?? new Set<string>();
    if (current) fpSet.add(current.fingerprint);
    const keySet = keysByGame.get(gameId) ?? new Set<string>();
    const bandNudge = nudgeByGameLv.get(`${gameId}:${level}`) ?? 0;

    const cand = generateBestCandidate({
      playDate: dateStr,
      gameId,
      level,
      recentFingerprints: fpSet,
      recentItemKeys: keySet,
      bandNudge,
      salt: `regen-${Date.now().toString(36)}`,
      maxCandidates: 20,
    });

    const nextStatus = current ? current.status : dateStr <= addDaysIso(utcTodayStr(), 1) ? 'live' : 'draft';
    await pool.query(
      `INSERT INTO daily_puzzles (
         play_date, game_id, level, puzzle_id, seed, puzzle_json, gen_version,
         grade_json, fingerprint, item_keys, status, created_at, updated_at
       ) VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, $8::jsonb, $9, $10, $11, now(), now())
       ON CONFLICT (play_date, game_id) DO UPDATE SET
         level = EXCLUDED.level,
         puzzle_id = EXCLUDED.puzzle_id,
         seed = EXCLUDED.seed,
         puzzle_json = EXCLUDED.puzzle_json,
         gen_version = EXCLUDED.gen_version,
         grade_json = EXCLUDED.grade_json,
         fingerprint = EXCLUDED.fingerprint,
         item_keys = EXCLUDED.item_keys,
         status = EXCLUDED.status,
         updated_at = now()`,
      [
        dateStr,
        gameId,
        cand.level,
        cand.puzzleId,
        cand.seed,
        JSON.stringify(cand.puzzle),
        cand.genVersion,
        JSON.stringify(cand.grade),
        cand.fingerprint,
        cand.itemKeys,
        nextStatus,
      ],
    );

    invalidateDailyCache(dateStr);
    return c.json({
      ok: true,
      playDate: dateStr,
      gameId,
      level: cand.level,
      puzzleId: cand.puzzleId,
      status: nextStatus,
      grade: cand.grade,
      candidatesTested: cand.candidatesTested,
      durationMs: cand.durationMs,
    });
  });

  /* Admin lock/unlock a daily puzzle */
  app.post('/v1/admin/daily/:date/:gameId/lock', requireAdminKey, async (c) => {
    const dateStr = c.req.param('date').trim();
    const gameId = c.req.param('gameId').trim();
    if (!DATE_RE.test(dateStr)) return c.json({ error: 'invalid_date' }, 400);
    if (!GAMES.some((g) => g.id === gameId)) return c.json({ error: 'unknown_game' }, 400);

    const rawBody = await c.req.json().catch(() => null);
    const parsed = lockBodySchema.safeParse(rawBody);
    if (!parsed.success) return c.json({ error: 'invalid_payload', message: 'Expected { locked: boolean }' }, 400);

    const nextStatus = parsed.data.locked
      ? 'locked'
      : dateStr <= addDaysIso(utcTodayStr(), 1)
        ? 'live'
        : 'draft';

    const upd = await pool.query(
      `UPDATE daily_puzzles
       SET status = $3, updated_at = now()
       WHERE play_date = $1 AND game_id = $2
       RETURNING puzzle_id, status`,
      [dateStr, gameId, nextStatus],
    );
    if (!upd.rows[0]) {
      return c.json({ error: 'not_found', message: 'Daily puzzle row not found for that date/game' }, 404);
    }
    invalidateDailyCache(dateStr);
    return c.json({ ok: true, playDate: dateStr, gameId, status: upd.rows[0].status });
  });

  /* Admin calibration dashboard data */
  app.get('/v1/admin/calibration', requireAdminKey, async (c) => {
    const refresh = c.req.query('refresh') === '1';
    if (refresh) {
      await refreshCalibrationStats(30);
    }
    const res = await pool.query<{
      game_id: string;
      level: number;
      window_days: number;
      run_count: number;
      solve_rate: number;
      median_sec: number;
      avg_hints: number;
      flagged: boolean;
      flag_reason: string;
      band_nudge: number;
      updated_at: string;
    }>(
      `SELECT game_id, level, window_days, run_count, solve_rate, median_sec, avg_hints,
              flagged, flag_reason, band_nudge, updated_at::text
       FROM daily_calibration
       ORDER BY flagged DESC, game_id ASC, level ASC`,
    );
    return c.json({ rows: res.rows });
  });

  return app;
}

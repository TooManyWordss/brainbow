import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { GAMES, dayDiff } from '../shared/catalog.js';

export const GEN_VERSION = 'v2-single-round';

export interface GradeResult {
  solvable: boolean;
  unique: boolean | null;
  par: number | null;
  difficulty: number;
  inBand: boolean;
  qualityScore: number;
  fingerprint: string;
  itemKeys: string[];
  issues: string[];
}

export interface GeneratedCandidate {
  puzzleId: string;
  playDate: string;
  gameId: string;
  level: number;
  seed: string;
  puzzle: Record<string, unknown>;
  grade: GradeResult;
  fingerprint: string;
  itemKeys: string[];
  genVersion: string;
  candidatesTested: number;
  durationMs: number;
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function resolveRepoRoot(): string {
  const candidates = [
    path.resolve(__dirname, '../../..'), // backend/src/modules -> repo root
    path.resolve(__dirname, '../..'),
    process.cwd(),
    path.resolve(process.cwd(), '..'),
  ];
  for (const dir of candidates) {
    if (existsSync(path.join(dir, 'js', 'data.js')) && existsSync(path.join(dir, 'js', 'games', 'locks.js'))) {
      return dir;
    }
  }
  throw new Error(`Unable to locate Brainbow repo js/ directory from ${__dirname} (cwd=${process.cwd()})`);
}

interface EngineSandbox {
  ctx: vm.Context & {
    curDiff: number;
    playDate: string;
    seedRng: (s: string) => void;
    GEN: Record<string, (lv: number, opts?: { pickRandom?: boolean; bandNudge?: number }) => Record<string, unknown>>;
    GRADE: Record<string, (puzzle: Record<string, unknown>, lv: number) => GradeResult>;
    GRADE_UTIL?: {
      fingerprint: (gameId: string, puzzle: Record<string, unknown>) => string;
      extractItemKeys: (gameId: string, puzzle: Record<string, unknown>) => string[];
    };
  };
}

let cachedSandbox: EngineSandbox | null = null;

function getSandbox(): EngineSandbox {
  if (cachedSandbox) return cachedSandbox;

  const root = resolveRepoRoot();
  let rngS = 1;

  const ctxObj: Record<string, unknown> = {
    console,
    Math,
    Date,
    Array,
    Object,
    Set,
    Map,
    Uint8Array,
    Uint16Array,
    Uint32Array,
    Int8Array,
    Int32Array,
    Float32Array,
    Uint8ClampedArray,
    Number,
    String,
    Boolean,
    RegExp,
    JSON,
    Promise,
    Error,
    TypeError,
    RangeError,
    isFinite,
    isNaN,
    parseInt,
    parseFloat,
    encodeURIComponent,
    decodeURIComponent,
    esc: (s: unknown) => String(s == null ? '' : s),
    S: { prefs: { sound: false, haptics: false, theme: 'dark' }, coins: 100, best: {}, days: {}, hist: {}, xp: {} },
    curDiff: 0,
    playDate: '2026-12-21',
    diffLv: () => ctxObj.curDiff as number,
    byDiff: <T>(arr: T[]) => arr[Math.min(ctxObj.curDiff as number, arr.length - 1)],
    dayNo: () => Math.round(Date.parse(`${ctxObj.playDate as string}T00:00:00Z`) / 864e5),
    reducedMotion: () => false,
    gPaused: false,
    gStage: 'off',
    gSession: 0,
    gNow: () => Date.now(),
    gElapsed: () => 0,
    gPts: (p: number) => `+${Math.round(p * 0.7)} pts`,
    gLater: () => null,
    gCancel: () => {},
    gClean: () => {},
    gOn: () => () => {},
    gHint: () => {},
    hintShow: () => {},
    gDrag: () => {},
    gTrace: () => {},
    trackPointer: () => () => {},
    holdPointer: () => {},
    releasePointer: () => {},
    swallowClick: () => {},
    cancelGesture: () => {},
    gestureStop: null,
    pips: () => '',
    gBar: () => '',
    gMsg: () => '',
    stageClear: () => {},
    showResult: () => {},
    sfx: () => {},
    tone: () => {},
    haptic: () => {},
    toast: () => {},
    unlockAudio: () => {},
    audioCtx: () => null,
    soundOn: () => false,
    $: () => null,
    $$: () => [],
    IMPL: {},
    GEN: {},
    GRADE: {},
    document: {
      activeElement: null,
      hidden: false,
      addEventListener: () => {},
      removeEventListener: () => {},
    },
    window: {
      devicePixelRatio: 1,
      innerWidth: 390,
      innerHeight: 844,
      matchMedia: () => ({ matches: false }),
      addEventListener: () => {},
      removeEventListener: () => {},
    },
    navigator: { onLine: false },
    localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    CSS: { escape: (s: string) => s },
    seedRng: (str: string) => {
      let h = 1779033703 ^ str.length;
      for (let i = 0; i < str.length; i++) {
        h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
        h = (h << 13) | (h >>> 19);
      }
      rngS = h >>> 0;
    },
    rand: () => {
      rngS = (rngS + 0x6d2b79f5) | 0;
      let t = Math.imul(rngS ^ (rngS >>> 15), 1 | rngS);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    rnd: (n: number) => Math.floor((ctxObj.rand as () => number)() * n),
    pick: <T>(a: T[]) => a[(ctxObj.rnd as (n: number) => number)(a.length)]!,
    shuffle: <T>(a: T[]) => {
      const out = a.slice();
      const r = ctxObj.rnd as (n: number) => number;
      for (let i = out.length - 1; i > 0; i--) {
        const j = r(i + 1);
        const tmp = out[i]!;
        out[i] = out[j]!;
        out[j] = tmp;
      }
      return out;
    },
    daily: <T>(arr: T[], n: number, salt: string) => {
      let h = 0;
      for (let i = 0; i < salt.length; i++) h = Math.imul(h ^ salt.charCodeAt(i), 2654435761);
      const r = () => {
        h = (h + 0x6d2b79f5) | 0;
        let t = Math.imul(h ^ (h >>> 15), 1 | h);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
      const a = arr.slice();
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(r() * (i + 1));
        const tmp = a[i]!;
        a[i] = a[j]!;
        a[j] = tmp;
      }
      if (!a.length) return a;
      const dn = (ctxObj.dayNo as () => number)();
      const s = (((dn * n) % a.length) + a.length) % a.length;
      return Array.from({ length: Math.min(n, a.length) }, (_, i) => a[(s + i) % a.length]!);
    },
  };
  ctxObj.globalThis = ctxObj;

  const ctx = vm.createContext(ctxObj) as EngineSandbox['ctx'];

  const load = (relPath: string) => {
    const full = path.join(root, relPath);
    if (!existsSync(full)) return;
    vm.runInContext(readFileSync(full, 'utf8'), ctx, { filename: relPath });
  };

  load('js/data.js');
  load('js/dictionary-data.js');
  load('js/dictionary.js');
  load('js/games/ripple-data.js');
  load('js/games/anagram-data.js');
  load('js/games/pairs-data.js');
  load('js/games/globe-data.js');
  load('js/games/loop-data.js');
  load('js/games/safari-art.js');
  load('js/games/slip-data.js');

  for (const g of GAMES) {
    load(`js/games/${g.id}.js`);
  }

  load('js/grader.js');

  cachedSandbox = { ctx };
  return cachedSandbox;
}

export function resetEngineSandbox(): void {
  cachedSandbox = null;
}

/* Balanced per-game daily level assignment:
   Each game gets 1 randomized level per day (deterministic from date + gameId),
   matching dayDiff() while preventing any single day from skewing overwhelmingly to Omega or Easy. */
export function pickBalancedDailyLevels(dateStr: string): Map<string, number> {
  const levels = new Map<string, number>();
  const counts = [0, 0, 0, 0, 0];
  for (const g of GAMES) {
    const lv = dayDiff(dateStr, g.id);
    levels.set(g.id, lv);
    counts[lv] = (counts[lv] ?? 0) + 1;
  }
  // Keep exact dayDiff parity when distribution is healthy (at most 7 of any one tier out of 25 games)
  const maxPerTier = 7;
  for (const g of GAMES) {
    const lv = levels.get(g.id)!;
    if ((counts[lv] ?? 0) > maxPerTier) {
      let minLv = 0;
      for (let i = 1; i < 5; i++) {
        if ((counts[i] ?? 0) < (counts[minLv] ?? 0)) minLv = i;
      }
      counts[lv]!--;
      counts[minLv]!++;
      levels.set(g.id, minLv);
    }
  }
  return levels;
}

const HEAVY_GAMES = new Set(['catnap', 'plots', 'locks', 'ripple', 'spill', 'tumble', 'rotate']);
const WIDE_POOL_GAMES = new Set(['globe', 'link', 'odd', 'pairs', 'safari', 'loop', 'path']);

function fallbackFingerprint(gameId: string, puzzle: Record<string, unknown>): string {
  return createHash('sha256')
    .update(`${gameId}:${JSON.stringify(puzzle)}`)
    .digest('hex')
    .slice(0, 24);
}

export interface GenerateCandidateOptions {
  playDate: string;
  gameId: string;
  level: number;
  recentFingerprints?: ReadonlySet<string>;
  recentItemKeys?: ReadonlySet<string>;
  bandNudge?: number;
  maxCandidates?: number;
  salt?: string;
}

export function generateBestCandidate(opts: GenerateCandidateOptions): GeneratedCandidate {
  const t0 = Date.now();
  const { ctx } = getSandbox();
  const genFn = ctx.GEN[opts.gameId];
  if (typeof genFn !== 'function') {
    throw new Error(`Generator GEN.${opts.gameId} is not registered`);
  }
  const gradeFn = ctx.GRADE[opts.gameId];
  const recentFp = opts.recentFingerprints ?? new Set<string>();
  const recentKeys = opts.recentItemKeys ?? new Set<string>();
  const maxCands =
    opts.maxCandidates ??
    (opts.gameId === 'path' && opts.level === 0
      ? 60
      : WIDE_POOL_GAMES.has(opts.gameId)
        ? 24
        : HEAVY_GAMES.has(opts.gameId)
          ? 10
          : 18);
  const salt = opts.salt ? `|${opts.salt}` : '';

  let best: {
    seed: string;
    puzzle: Record<string, unknown>;
    grade: GradeResult;
    rankScore: number;
  } | null = null;

  let tested = 0;

  for (let c = 0; c < maxCands; c++) {
    const seed = `${opts.playDate}|${opts.gameId}|${opts.level}|${GEN_VERSION}${salt}|c${c}`;
    ctx.playDate = opts.playDate;
    ctx.curDiff = opts.level;
    ctx.seedRng(seed);

    let rawPuzzle: Record<string, unknown>;
    try {
      rawPuzzle = genFn(opts.level, {
        pickRandom: c > 0 || Boolean(opts.salt),
        bandNudge: opts.bandNudge ?? 0,
      });
    } catch {
      continue;
    }

    // Round-trip JSON to guarantee 100% frozen serializability
    const puzzle = JSON.parse(JSON.stringify(rawPuzzle)) as Record<string, unknown>;
    tested++;

    const grade: GradeResult =
      typeof gradeFn === 'function'
        ? gradeFn(puzzle, opts.level)
        : {
            solvable: true,
            unique: null,
            par: null,
            difficulty: 50,
            inBand: true,
            qualityScore: 75,
            fingerprint: fallbackFingerprint(opts.gameId, puzzle),
            itemKeys: [],
            issues: [],
          };

    if (!grade.fingerprint) {
      grade.fingerprint = fallbackFingerprint(opts.gameId, puzzle);
    }
    if (!Array.isArray(grade.itemKeys)) {
      grade.itemKeys = [];
    }

    // Compute composite rank score (higher is better)
    let rankScore = Number.isFinite(grade.qualityScore) ? grade.qualityScore : 50;
    if (!grade.solvable) rankScore -= 1000;
    if (grade.unique === false) rankScore -= 250;
    if (!grade.inBand) rankScore -= 35;

    // 90-day novelty check on exact fingerprint
    const isDuplicateFp = recentFp.has(grade.fingerprint);
    if (isDuplicateFp) rankScore -= 500;

    // Theme/item no-repeat check (cities, link words, odd sets, pairs, loop, slip)
    let overlapCount = 0;
    for (const k of grade.itemKeys) {
      if (recentKeys.has(k)) overlapCount++;
    }
    if (overlapCount > 0) {
      rankScore -= Math.min(240, overlapCount * 80);
    }

    // Apply gentle calibration band nudge if available (-15..+15)
    if (opts.bandNudge && Number.isFinite(opts.bandNudge)) {
      const targetDiff = Math.max(10, Math.min(95, 20 + opts.level * 17 + opts.bandNudge));
      const dist = Math.abs((grade.difficulty || 50) - targetDiff);
      rankScore -= dist * 0.25;
    }

    if (!best || rankScore > best.rankScore) {
      best = { seed, puzzle, grade, rankScore };
    }

    // Early exit once we find an ideal, fresh, unique, in-band candidate
    if (
      grade.solvable &&
      grade.unique !== false &&
      grade.inBand &&
      !isDuplicateFp &&
      overlapCount === 0 &&
      grade.qualityScore >= 88 &&
      c >= 2
    ) {
      break;
    }
  }

  if (!best) {
    throw new Error(`Failed to generate any valid candidate for ${opts.gameId} (${opts.playDate}, lv=${opts.level})`);
  }

  const puzzleId = `${opts.playDate}:${opts.gameId}:${best.grade.fingerprint.slice(0, 12)}`;

  return {
    puzzleId,
    playDate: opts.playDate,
    gameId: opts.gameId,
    level: opts.level,
    seed: best.seed,
    puzzle: best.puzzle,
    grade: best.grade,
    fingerprint: best.grade.fingerprint,
    itemKeys: best.grade.itemKeys,
    genVersion: GEN_VERSION,
    candidatesTested: tested,
    durationMs: Date.now() - t0,
  };
}

import { GAMES, SPECTRUM } from './catalog.js';

/* What counts for Ranks. The app scores a puzzle on the device, so a score is only trusted for the public
   board when it fits what the server saw: the puzzle was opened while online, it is on that day's board,
   and enough time passed to really play it. */

export const SKILL_MAX = 70;
export const SPEED_MAX = 30;

/* Seconds for full speed points, Easy to Omega (same table as SPEED_SECS in js/game.js; a test keeps them equal).
   trail and catch time themselves, so they are not listed. */
export const SPEED_SECS: Readonly<Record<string, readonly number[]>> = {
  ripple: [25, 50, 100, 130, 170],
  link: [10, 15, 20, 28, 32],
  anagram: [45, 65, 90, 120, 150],
  tumble: [15, 25, 40, 50, 60],
  locks: [15, 20, 30, 45, 65],
  forge: [20, 35, 55, 75, 100],
  path: [15, 25, 40, 60, 85],
  pairs: [80, 90, 105, 120, 135],
  rotate: [35, 45, 60, 66, 70],
  odd: [45, 60, 70, 85, 95],
  pipes: [15, 30, 50, 70, 95],
  globe: [12, 14, 16, 18, 20],
  chain: [40, 50, 65, 80, 100],
  stack: [40, 60, 80, 100, 130],
  spill: [30, 40, 50, 60, 75],
  safari: [45, 90, 150, 220, 300],
  slip: [30, 60, 100, 160, 240],
  plots: [70, 95, 120, 150, 210],
  catnap: [20, 40, 70, 120, 180],
  loop: [25, 50, 80, 110, 150],
  sour: [15, 45, 60, 110, 160],
  bee: [10, 20, 35, 60, 90],
  hue: [15, 35, 60, 90, 150],
};

/** The least time a real play can take: a fifth of the full-speed time. Anything quicker was not played. */
export function minPlaySeconds(gameId: string, level: number): number {
  const full = SPEED_SECS[gameId]?.[level];
  return full ? Math.max(1, full * 0.2) : 5;
}

/** The highest score the app can give for a play of this length (70 for solving it, up to 30 for speed). */
export function maxScoreFor(gameId: string, level: number, seconds: number): number {
  const full = SPEED_SECS[gameId]?.[level];
  if (!full) return SKILL_MAX + SPEED_MAX;
  // the app rounds the seconds it reports, so allow for half a second
  const speed = Math.max(0, Math.min(1, (3 * full - Math.max(0, seconds - 0.5)) / (2 * full)));
  return SKILL_MAX + Math.round(SPEED_MAX * speed);
}

/* ---------- which games are on a date's board (same rotation as dayBoard in js/views/daily.js) ---------- */
const BOARD_MAX = 14;

const SEATS: ReadonlyArray<{ ids: string[]; q: number }> = (() => {
  const kinds = SPECTRUM.map((k) => ({ ids: GAMES.filter((g) => g.intel === k).map((g) => g.id), q: 1 })).filter(
    (k) => k.ids.length > 0,
  );
  for (let left = Math.min(BOARD_MAX, GAMES.length) - kinds.length; left > 0; left--) {
    kinds
      .filter((k) => k.q < k.ids.length)
      .sort((a, b) => (a.q + 1) / a.ids.length - (b.q + 1) / b.ids.length)[0]!.q++;
  }
  return kinds;
})();

function boardShuffle(list: readonly string[], seed: number): string[] {
  const a = list.slice();
  let s = seed | 0;
  for (let i = a.length - 1; i > 0; i--) {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    const j = ((t ^ (t >>> 14)) >>> 0) % (i + 1);
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

export function boardGameIds(date: string): Set<string> {
  const day = Math.round(Date.parse(`${date}T00:00:00Z`) / 864e5);
  const on = new Set<string>();
  SEATS.forEach(({ ids, q }, k) => {
    const n = ids.length;
    let g = n;
    let r = q;
    while (r) [g, r] = [r, g % r];
    const len = n / g;
    const round = Math.floor(day / len);
    const deck = boardShuffle(ids, round * 31 + k * 7919);
    const at = (day - round * len) * q;
    for (let i = 0; i < q; i++) on.add(deck[(at + i) % n]!);
  });
  return on;
}

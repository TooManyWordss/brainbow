#!/usr/bin/env node
/* node scripts/loop-puzzles.mjs: builds js/games/loop-data.js (Letter Loop) from the shipped word lists.
   Each level has more letters, more crossword words and, at the top, less everyday words. Same lists, same file. */
import { readFileSync, writeFileSync } from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const ctx = vm.createContext({});
vm.runInContext(['core', 'long'].map(f => readFileSync(path.join(root, 'js/lexicon', f + '.js'), 'utf8')).join(';\n') + ';this.LEXICON=LEXICON;', ctx);
const everyday = [], familiar = [];
for (let n = 3; n <= 8; n++) {
  for (const s of String(ctx.LEXICON.words[n] || '').split(' ')) {
    const t = s.slice(-1), w = s.replace(/\d$/, '');
    if (t === '2') { everyday.push(w); familiar.push(w); } else if (t === '1') familiar.push(w);
  }
}

/* wheel letters, crossword words (aim and least), and which words may be asked for */
const TIERS = [
  { n: 4, aim: 4, min: 3, pool: everyday, base: everyday },
  { n: 5, aim: 6, min: 5, pool: everyday, base: everyday },
  { n: 6, aim: 8, min: 7, pool: everyday, base: everyday },
  { n: 7, aim: 10, min: 9, pool: familiar, base: everyday },
  { n: 8, aim: 12, min: 10, pool: familiar, base: familiar },
];
const PER_TIER = 200, MAXW = 9, MAXH = 9;

let seed = 20261229;
const rand = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const key = w => [...w].sort().join('');
/* every word filed under its sorted letters, so a wheel only has to look up its own letter groups */
const index = words => { const m = new Map(); for (const w of words) if (w.length >= 3) { const k = key(w); if (m.has(k)) m.get(k).push(w); else m.set(k, [w]); } return m; };
const INDEX = new Map([[everyday, index(everyday)], [familiar, index(familiar)]]);
function subWords(base, pool) {
  const letters = key(base), keys = new Set();
  for (let m = 1; m < 1 << letters.length; m++) { let k = ''; for (let i = 0; i < letters.length; i++) if (m >> i & 1) k += letters[i]; if (k.length >= 3) keys.add(k); }
  return [...keys].flatMap(k => INDEX.get(pool).get(k) || []).filter(w => w !== base);
}

/* lay one more word across an existing one; returns the placement or null */
function place(grid, box, word) {
  const spots = [];
  for (const [key, ch] of grid) {
    const [r, c] = key.split(',').map(Number);
    for (let k = 0; k < word.length; k++) {
      if (word[k] !== ch) continue;
      for (const d of [0, 1]) {
        const r0 = d ? r - k : r, c0 = d ? c : c - k;
        let ok = true, crosses = 0;
        const at = (i, side) => (d ? (r0 + i) + ',' + (c0 + side) : (r0 + side) + ',' + (c0 + i));
        if (grid.has(at(-1, 0)) || grid.has(at(word.length, 0))) continue;
        for (let i = 0; i < word.length && ok; i++) {
          const have = grid.get(at(i, 0));
          if (have) { if (have !== word[i] || box.used.has(at(i, 0) + ':' + d)) ok = false; else crosses++; }
          else if (grid.has(at(i, 1)) || grid.has(at(i, -1))) ok = false;
        }
        if (!ok || !crosses || crosses === word.length) continue;
        const b = { r0: Math.min(box.r0, r0), c0: Math.min(box.c0, c0), r1: Math.max(box.r1, d ? r0 + word.length - 1 : r0), c1: Math.max(box.c1, d ? c0 : c0 + word.length - 1) };
        const w = b.c1 - b.c0 + 1, h = b.r1 - b.r0 + 1;
        if (w > MAXW || h > MAXH) continue;
        spots.push({ r: r0, c: c0, d, b, score: crosses * 100 - w * h - Math.abs(w - h) + rand() * 6 });
      }
    }
  }
  return spots.sort((a, b) => b.score - a.score)[0] || null;
}

function build(base, subs, t) {
  const grid = new Map(), box = { r0: 0, c0: 0, r1: 0, c1: base.length - 1, used: new Set() }, out = [];
  const put = (word, r, c, d) => { for (let i = 0; i < word.length; i++) { const k = (d ? r + i : r) + ',' + (d ? c : c + i); grid.set(k, word[i]); box.used.add(k + ':' + d); } out.push({ w: word, r, c, d }); };
  put(base, 0, 0, 0);
  /* a mix of lengths: longer words first more often than not, so the grid is not all three-letter words */
  const order = shuffle(subs).sort((a, b) => (b.length + rand() * 3) - (a.length + rand() * 3));
  for (const w of order) {
    if (out.length >= t.aim) break;
    /* no plural of a word already there, and not both spellings of HONOR and HONOUR */
    if (out.some(x => x.w === w || x.w === w + 'S' || w === x.w + 'S' || x.w.replace('OU', 'O') === w.replace('OU', 'O'))) continue;
    const p = place(grid, box, w);
    if (!p) continue;
    put(w, p.r, p.c, p.d);
    Object.assign(box, p.b);
  }
  if (out.length < t.min) return null;
  return out.map(x => x.w.toLowerCase() + (x.r - box.r0) + (x.c - box.c0) + x.d).join(' ');
}

const usedBase = new Set();
const tiers = TIERS.map(t => {
  const list = [];
  /* one puzzle per set of letters, so no two days share a wheel */
  for (const base of shuffle(t.base.filter(w => w.length === t.n))) {
    if (list.length >= PER_TIER) break;
    const set = key(base);
    if (usedBase.has(set) || base.endsWith('S') && t.n < 6) continue;
    const subs = subWords(base, t.pool);
    if (subs.length < t.min - 1) continue;
    const p = build(base, subs, t);
    if (!p) continue;
    usedBase.add(set);
    list.push(p);
  }
  return list;
});

writeFileSync(path.join(root, 'js/games/loop-data.js'), `'use strict';
/* Letter Loop puzzles, five difficulties. Each: grid words as word+row+column+upright.
   Made by scripts/loop-puzzles.mjs from the shipped word lists. Any other real word counts as a bonus. */
const LOOP_PUZZLES=[${tiers.map(l => '[' + l.map(p => JSON.stringify(p)).join(',\n') + ']').join(',\n')}];
`);
console.log(tiers.map((l, i) => `tier ${i}: ${l.length} puzzles, ${(l.reduce((a, p) => a + p.split(' ').length, 0) / l.length).toFixed(1)} words, ${new Set(l.flatMap(p => p.split(' ').map(x => x.slice(0, -3)))).size} different words`).join('\n'));

/* Shared helpers for the word pipeline. No dependencies. */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';

export const HERE = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(HERE, '../..');
export const DATA = path.join(HERE, 'data');
export const SEED = 20261228;

export const data = f => path.join(DATA, f);
export const readText = f => readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
/* every word of a plain list; a line starting with # is a note */
export const readWords = f => existsSync(f) ? readText(f).split('\n').filter(l => !l.startsWith('#')).join(' ').split(/\s+/).filter(Boolean).map(w => w.toUpperCase()) : [];
export function readTsvGz(f){
  const rows = gunzipSync(readFileSync(f)).toString('utf8').split(/\r?\n/).filter(Boolean).map(l => l.split('\t'));
  const head = rows.shift();
  return rows.map(r => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
}
/* files are always written with \n, so a run gives the same bytes on every machine */
export const writeText = (f, s) => writeFileSync(f, s.endsWith('\n') ? s : s + '\n');

/* small repeatable random numbers */
export function rng(seed){
  let s = seed | 0;
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function shuffled(a, rand){ const o = a.slice(); for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; }
export function hash(s){ let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; }
/* one word in five is never trained on: it is only used to measure the result */
export const isHeldOut = w => hash('held-out ' + w) % 5 === 0;

/* the words an inflected form can come from: BAKING -> BAKE, BERRIES -> BERRY */
export function parents(w){
  const out = [], put = (x, kind) => { if (x.length >= 2) out.push([x, kind]); };
  const cut = n => w.slice(0, -n), undouble = s => /([BDGKLMNPRTVZ])\1$/.test(s) ? s.slice(0, -1) : '';
  if (w.endsWith('IES')) put(cut(3) + 'Y', 's');
  if (w.endsWith('ES')) put(cut(2), 's');
  if (w.endsWith('S') && !w.endsWith('SS')) put(cut(1), 's');
  for (const [suf, kind] of [['ED', 'ed'], ['ING', 'ing'], ['ER', 'er'], ['EST', 'est'], ['Y', 'y']]) if (w.endsWith(suf)) {
    const b = cut(suf.length); put(b, kind); put(b + 'E', kind); if (undouble(b)) put(undouble(b), kind);
    if (b.endsWith('I') && kind !== 'ing') put(b.slice(0, -1) + 'Y', kind);
  }
  if (w.endsWith('LY')) { put(cut(2), 'ly'); if (w.endsWith('ILY')) put(cut(3) + 'Y', 'ly'); }
  if (w.endsWith('NESS')) { put(cut(4), 'ness'); if (w.endsWith('INESS')) put(cut(5) + 'Y', 'ness'); }
  for (const pre of ['UN', 'RE']) if (w.startsWith(pre) && w.length > 5) put(w.slice(2), pre);
  return out;
}

/* fewest one-letter steps from a to every word of a set within max */
const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
export function graph(words){
  const set = words instanceof Set ? words : new Set(words), adj = new Map(), buckets = new Map();
  for (const w of set) { adj.set(w, []); for (let i = 0; i < w.length; i++) { const k = w.slice(0, i) + '*' + w.slice(i + 1); if (!buckets.has(k)) buckets.set(k, []); buckets.get(k).push(w); } }
  for (const l of buckets.values()) for (const a of l) for (const b of l) if (a !== b) adj.get(a).push(b);
  return adj;
}
export function distances(from, adj, max){
  const d = new Map([[from, 0]]), q = [from];
  for (let i = 0; i < q.length; i++) { const n = d.get(q[i]); if (n >= max) continue; for (const x of adj.get(q[i]) || []) if (!d.has(x)) { d.set(x, n + 1); q.push(x); } }
  return d;
}
export { ABC };

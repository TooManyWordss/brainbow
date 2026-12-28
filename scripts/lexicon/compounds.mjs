/* Word pairs for Word Train and Link Logic: FIRE + ALARM, SNOW + BALL.
   Accepted: our own checked pairs, WordNet's, and every familiar one-word compound (BEDROOM) that is not an accident.
   Playable (puzzles are built from these): our own pairs, and pairs both labellers call familiar. */
import { existsSync, readFileSync } from 'node:fs';
import { data, readText, readTsvGz } from './lib.mjs';

const LINK = new URL('../../js/games/link.js', import.meta.url);
const pairsIn = f => existsSync(data(f)) ? readText(data(f)).split('\n').filter(l => l && !l.startsWith('#')).map(l => l.trim().split(/\s+/)) : [];
export const FAMILIAR = new Set(['common', 'endpoint']);

/* a familiar word that splits into two familiar words: BED+ROOM, but also CAR+PET */
export function closedSplits(tier){
  const out = [];
  for (const [w, t] of tier) if (FAMILIAR.has(t)) for (let i = 2; i <= w.length - 2; i++) {
    const a = w.slice(0, i), b = w.slice(i);
    if ((a.length > 2 ? FAMILIAR.has(tier.get(a)) : /^(UP|ON|IN|BY|TV|GO|NO)$/.test(a)) && (b.length > 2 ? FAMILIAR.has(tier.get(b)) : /^(UP|ON|IN|BY|TV|GO|OR|OF)$/.test(b))) out.push([a, b]);
  }
  return out;
}
export function buildCompounds({ tier, blocked, vulgar, report }){
  const pairs = new Map(), key = (a, b) => a + ' ' + b;
  const bad = w => blocked.has(w) || vulgar.has(w), part = w => /^[A-Z]{2,12}$/.test(w);
  const add = (a, b, play, rank) => {
    if (!part(a) || !part(b) || a === b || bad(a) || bad(b) || bad(a + b)) return;
    const k = key(a, b), p = pairs.get(k) || { a, b, play: false, rank: 9 };
    p.play ||= play; p.rank = Math.min(p.rank, rank); pairs.set(k, p);
  };
  /* accidents.txt: "CAR PET" */
  const accidents = new Set(pairsIn('accidents.txt').map(p => key(p[0], p[1])));
  const refused = new Set(pairsIn('pairs-refused.txt').map(p => key(p[0], p[1])));
  /* pairs-curated.txt: "SNOW BALL", or "CHESS QUEEN A" for a pair that is right but never asked for */
  for (const [a, b, x] of pairsIn('pairs-curated.txt')) add(a, b, x !== 'A', 0);
  /* pair-labels.txt: "SNOW DAY E E": a letter from each labeller, E familiar pair, A real but not familiar, X not a pair */
  const labelled = new Map(pairsIn('pair-labels.txt').map(([a, b, x, y]) => [key(a, b), [x, y]]));
  for (const [k, [x, y]] of labelled) { const [a, b] = k.split(' '); if (x === 'X' && y === 'X') refused.add(k); else add(a, b, x === 'E' && y === 'E', x === 'E' && y === 'E' ? 1 : 2); }
  for (const r of readTsvGz(data('wordnet-pairs.tsv.gz'))) if (r.proper !== '1') { const a = r.a.toUpperCase(), b = r.b.toUpperCase(); if (r.form !== 'closed') add(a, b, false, +r.tagcount ? 2 : 3); }
  for (const [a, b] of closedSplits(tier)) if (!accidents.has(key(a, b))) add(a, b, false, 2);
  for (const k of [...accidents, ...refused]) if (pairs.has(k) && pairs.get(k).rank > 0) pairs.delete(k);

  /* a train only ever stands on a playable word, so a pair that starts anywhere else would never be asked about */
  const stands = new Set(); for (const p of pairs.values()) if (p.play) stands.add(p.a).add(p.b);
  /* Link Logic turns down a decoy that also goes with the answer, so it needs every pair between its own cards */
  const cards = new Set(readFileSync(LINK, 'utf8').match(/\b[A-Z]{3,}\b/g));
  /* the rarest ones stay out of the download: the online lookup knows them */
  for (const [k, p] of pairs) if (p.rank === 3 && !(cards.has(p.a) && cards.has(p.b)) && tier.get(p.b) !== 'endpoint') pairs.delete(k);
  for (const [k, p] of pairs) if (!p.play && !(cards.has(p.a) && cards.has(p.b)) && !(stands.has(p.a) && (FAMILIAR.has(tier.get(p.b)) || stands.has(p.b)))) pairs.delete(k);

  const by = new Map();
  for (const p of pairs.values()) { if (!by.has(p.a)) by.set(p.a, []); by.get(p.a).push(p); }
  const fame = w => ({ endpoint: 0, common: 1 })[tier.get(w)] ?? 2;
  const text = [...by].sort((x, y) => x[0] < y[0] ? -1 : 1).map(([a, l]) => a + ':' +
    l.sort((p, q) => q.play - p.play || p.rank - q.rank || fame(p.b) - fame(q.b) || (p.b < q.b ? -1 : 1)).map(p => p.b + (p.play ? '1' : '')).join(' ')).join(';');
  const live = [...accidents].filter(k => !pairs.has(k)).sort();
  report.compounds = { accepted: pairs.size, playable: [...pairs.values()].filter(p => p.play).length, accidents: live.length };
  return { text, accidents: live.join(';') };
}

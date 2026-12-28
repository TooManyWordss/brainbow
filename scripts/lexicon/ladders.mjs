/* Word Ripple ladders. A ladder is kept only when it is honest: the shortest climb through familiar words is as short as
   the shortest climb through every accepted word, so Best is both true and reachable. It must also be climbable, in the
   same number of steps, with the words older versions of the app accept. */
import { SEED, distances, graph, rng, shuffled } from './lib.mjs';

export const LEVELS = [{ len: 3, lo: 4, hi: 4 }, { len: 4, lo: 5, hi: 6 }, { len: 4, lo: 7, hi: 8 }, { len: 5, lo: 5, hi: 6 }, { len: 5, lo: 6, hi: 7 }];
const PER_LEVEL = 500, USES = 6;

export function buildLadders({ of, before, report }){
  const graphs = {}; report.ladders = [];
  return LEVELS.map(({ len, lo, hi }, lv) => {
    const g = graphs[len] ||= (() => {
      const all = of(len, ['accepted', 'common', 'endpoint', 'rude']);
      return { all: graph(all), common: graph(of(len, ['common', 'endpoint'])), old: graph([...all].filter(w => before.has(w))), ends: [...of(len, ['endpoint'])].sort() };
    })();
    const rand = rng(SEED + lv), found = [];
    for (const a of g.ends) {
      const dc = distances(a, g.common, hi), da = distances(a, g.all, hi), dold = distances(a, g.old, hi);
      for (const b of g.ends) { const d = dc.get(b); if (b > a && d >= lo && da.get(b) === d && dold.get(b) === d) found.push([a, b, d]); }
    }
    /* spread the ladders over many words instead of a few well-connected ones */
    const uses = new Map(), out = [];
    for (let cap = 1; cap <= USES && out.length < PER_LEVEL; cap++) for (const l of shuffled(found, rand)) {
      if (out.length >= PER_LEVEL) break;
      if ((uses.get(l[0]) || 0) >= cap || (uses.get(l[1]) || 0) >= cap || out.includes(l)) continue;
      out.push(l); for (const w of [l[0], l[1]]) uses.set(w, (uses.get(w) || 0) + 1);
    }
    report.ladders.push({ level: lv, possible: found.length, kept: out.length, words: uses.size });
    if (out.length < 300) throw Error(`level ${lv}: only ${out.length} ladders, 300 are needed`);
    return out.map(l => l.join('')).sort();
  });
}

/* A small gradient-boosted tree classifier: enough for a few thousand labels, no dependencies, and the same result on
   every run. Targets may be soft (0.5 when the two labellers disagree). */
const sigmoid = x => 1 / (1 + Math.exp(-x));

function bestSplit(X, g, h, rows, minLeaf){
  let G = 0, H = 0; for (const r of rows) { G += g[r]; H += h[r]; }
  const base = G * G / (H + 1); let best = null;
  for (let f = 0; f < X[0].length; f++) {
    const s = rows.slice().sort((a, b) => X[a][f] - X[b][f] || a - b); let gl = 0, hl = 0;
    for (let i = 0; i < s.length - 1; i++) {
      gl += g[s[i]]; hl += h[s[i]];
      if (i + 1 < minLeaf || s.length - i - 1 < minLeaf || X[s[i]][f] === X[s[i + 1]][f]) continue;
      const gain = gl * gl / (hl + 1) + (G - gl) ** 2 / (H - hl + 1) - base;
      if (!best || gain > best.gain + 1e-9) best = { gain, f, at: (X[s[i]][f] + X[s[i + 1]][f]) / 2 };
    }
  }
  return best && best.gain > 1e-6 ? best : null;
}
function grow(X, g, h, rows, depth, o){
  const s = depth ? bestSplit(X, g, h, rows, o.minLeaf) : null;
  if (!s) { let G = 0, H = 0; for (const r of rows) { G += g[r]; H += h[r]; } return { v: o.rate * G / (H + 1) }; }
  return { f: s.f, at: s.at, lo: grow(X, g, h, rows.filter(r => X[r][s.f] < s.at), depth - 1, o), hi: grow(X, g, h, rows.filter(r => X[r][s.f] >= s.at), depth - 1, o) };
}
const walk = (t, x) => { while (t.v === undefined) t = x[t.f] < t.at ? t.lo : t.hi; return t.v; };

export function fit(X, y, opts){
  const o = { trees: 120, depth: 3, rate: 0.08, minLeaf: 12, ...opts };
  const mean = y.reduce((a, b) => a + b, 0) / y.length, bias = Math.log(mean / (1 - mean));
  const F = y.map(() => bias), rows = y.map((_, i) => i), trees = [];
  for (let k = 0; k < o.trees; k++) {
    const p = F.map(sigmoid), t = grow(X, y.map((v, i) => v - p[i]), p.map(v => v * (1 - v)), rows, o.depth, o);
    trees.push(t); for (const i of rows) F[i] += walk(t, X[i]);
  }
  return x => sigmoid(trees.reduce((s, t) => s + walk(t, x), bias));
}
/* a probability for every training row from a model that never saw it, for choosing the cut-off honestly */
export function outOfFold(X, y, folds, opts){
  const out = new Array(y.length);
  for (let k = 0; k < folds; k++) {
    const tr = y.map((_, i) => i).filter(i => i % folds !== k), m = fit(tr.map(i => X[i]), tr.map(i => y[i]), opts);
    for (let i = k; i < y.length; i += folds) out[i] = m(X[i]);
  }
  return out;
}
/* the lowest cut-off whose precision on clear labels is still at least `want` */
export function cutoff(p, y, want){
  const s = p.map((v, i) => [v, y[i]]).filter(r => r[1] !== 0.5).sort((a, b) => b[0] - a[0]);
  let hit = 0, best = 1; s.forEach((r, i) => { hit += r[1]; if (i > 20 && hit / (i + 1) >= want) best = r[0]; });
  return best;
}

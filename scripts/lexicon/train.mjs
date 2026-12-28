#!/usr/bin/env node
/* npm run dict:train: turns the evidence about each word into the lists the games ship.
     data/features-snapshot.tsv.gz  what ENABLE, SCOWL, WordNet and Google Books say about each word (made by fetch.mjs)
     data/labels.jsonl              words judged independently by two AI models; one in five is held out for measuring
     data/{blocked,vulgar,modern,overrides,accepted-before}.txt  our own decisions, which always win over the model
   Same inputs, same output, byte for byte. Writes js/lexicon/*.js, backend/src/shared/lexicon-rules.ts, data/report.json */
import { existsSync } from 'node:fs';
import path from 'node:path';
import { ROOT, data, isHeldOut, parents, readTsvGz, readText, readWords, writeText } from './lib.mjs';
import { cutoff, fit, outOfFold } from './model.mjs';
import { buildCompounds } from './compounds.mjs';
import { buildLadders } from './ladders.mjs';

const COMMON_PRECISION = 0.94, ENDPOINT_PRECISION = 0.9, MAX_SHIPPED = 8;

/* ---------- evidence ---------- */
const feats = new Map(readTsvGz(data('features-snapshot.tsv.gz')).map(r => [r.word.toUpperCase(), {
  enable: r.enable === '1', scowl: +r.scowl || 0, name: +r.scowl_name || 0, books: +r.books_count || 0, lower: r.books_lower_share === '' ? 1 : +r.books_lower_share,
  pos: r.wn_pos || '', tags: +r.wn_tagcount || 0, lemma: r.wn_lemma || '', proper: r.wn_proper === '1',
}]));
const level = f => f && f.scowl ? f.scowl : 95, freq = f => f ? Math.log10(f.books + 1) : 0;
const POS = ['n', 'v', 'a', 'r'];
function vector(w){
  const f = feats.get(w); let pl = 95, pf = 0, pt = 0, kind = 0;
  const kinds = ['s', 'ed', 'ing', 'er', 'est', 'y', 'ly', 'ness', 'UN', 'RE'];
  for (const [p, k] of parents(w)) { const g = feats.get(p); if (g && level(g) < pl) { pl = level(g); pf = freq(g); pt = Math.log1p(g.tags); kind = kinds.indexOf(k) + 1; } }
  return [level(f), freq(f), f ? f.lower : 0, f && f.name ? f.name : 95, f && f.enable ? 1 : 0, Math.log1p(f ? f.tags : 0),
    f && f.pos ? 1 : 0, ...POS.map(p => f && f.pos.includes(p) ? 1 : 0), f && f.proper ? 1 : 0, w.length, pl, pf, pt, kind, Math.min(level(f), pl)];
}

/* ---------- labels ---------- */
const labels = readText(data('labels.jsonl')).split('\n').filter(Boolean).map(l => JSON.parse(l));
/* 1 when both labellers say yes, 0 when both say no, 0.5 when they disagree */
const target = (l, yes) => (yes.includes(l.opus) + yes.includes(l.gemini)) / 2;
const report = { labels: labels.length, heldOut: labels.filter(l => isHeldOut(l.w)).length };
{
  const n = labels.length, cats = 'ECAXR'.split('');
  const same = labels.filter(l => l.opus === l.gemini).length / n;
  const chance = cats.reduce((s, c) => s + labels.filter(l => l.opus === c).length * labels.filter(l => l.gemini === c).length, 0) / n / n;
  const show = l => l === 'E' || l === 'C';
  report.agreement = { exact: +same.toFixed(3), kappa: +((same - chance) / (1 - chance)).toFixed(3), onShowing: +(labels.filter(l => show(l.opus) === show(l.gemini)).length / n).toFixed(3) };
}
function learn(name, rows, yes, want, opts){
  const tr = rows.filter(l => !isHeldOut(l.w)), te = rows.filter(l => isHeldOut(l.w));
  const X = tr.map(l => vector(l.w)), y = tr.map(l => target(l, yes));
  const at = cutoff(outOfFold(X, y, 5, opts), y, want), model = fit(X, y, opts);
  const m = { tp: 0, fp: 0, fn: 0, tn: 0 }, wrong = [];
  for (const l of te) { const t = target(l, yes); if (t === 0.5) continue; const p = model(vector(l.w)) >= at; m[p ? (t ? 'tp' : 'fp') : (t ? 'fn' : 'tn')]++; if (p && !t) wrong.push(l.w); }
  report[name] = { trainedOn: tr.length, cutoff: +at.toFixed(3), heldOut: m, precision: +(m.tp / (m.tp + m.fp)).toFixed(3), recall: +(m.tp / (m.tp + m.fn)).toFixed(3), wronglyShown: wrong.sort() };
  return w => model(vector(w)) >= at;
}
const clean = labels.filter(l => l.opus !== 'R' && l.gemini !== 'R');
const looksCommon = learn('common', clean, ['E', 'C'], COMMON_PRECISION);
const looksEveryday = learn('endpoint', clean, ['E'], ENDPOINT_PRECISION);
/* ENABLE is the standard for word games, so it is accepted whole. The model only judges words ENABLE does not have. */
const outside = clean.filter(l => !(feats.get(l.w) || {}).enable);
const looksReal = learn('real', outside, ['E', 'C', 'A'], 0.9, { trees: 60, depth: 2 });

/* ---------- decisions ---------- */
const blocked = new Set(readWords(data('blocked.txt'))), vulgar = new Set(readWords(data('vulgar.txt')));
for (const l of labels) if (l.opus === 'R' || l.gemini === 'R') vulgar.add(l.w);
const modern = new Set(readWords(data('modern.txt'))), before = new Set(readWords(data('accepted-before.txt')));
/* overrides.txt: "WORD tier", tier = endpoint, common, accepted, rude or refused */
const overrides = new Map((existsSync(data('overrides.txt')) ? readText(data('overrides.txt')) : '').split('\n').filter(l => l && !l.startsWith('#')).map(l => l.trim().split(/\s+/)));
const label = new Map(labels.map(l => [l.w, l]));

const tier = new Map(), likely = [];
for (const w of new Set([...feats.keys(), ...modern, ...before])) {
  if (!/^[A-Z]{3,15}$/.test(w) || blocked.has(w)) continue;
  const f = feats.get(w), o = overrides.get(w), l = label.get(w);
  if (o === 'refused') continue;
  const known = (f && f.enable) || modern.has(w) || before.has(w) || !!o;
  /* outside ENABLE a word needs SCOWL's general list and the model's yes; two labellers saying "not a word" settles it */
  const real = known || (f && f.scowl && f.scowl <= 60 && looksReal(w) && !(l && l.opus === 'X' && l.gemini === 'X'));
  if (!real) { if (f && f.scowl && w.length <= 8) likely.push(w); continue; }
  let t = 'accepted';
  if (o) t = o;
  else if (vulgar.has(w)) t = 'rude';
  else if (l && l.opus === l.gemini) t = { E: 'endpoint', C: 'common' }[l.opus] || 'accepted';
  else if (looksCommon(w)) t = looksEveryday(w) ? 'endpoint' : 'common';
  tier.set(w, t);
}
for (const w of before) if (!blocked.has(w) && !tier.has(w)) throw Error(`${w} was accepted before and would be lost`);

/* ---------- output ---------- */
const MARK = { rude: '0', accepted: '', common: '1', endpoint: '2' };
const listOf = n => [...tier].filter(([w]) => w.length === n).sort((a, b) => a[0] < b[0] ? -1 : 1).map(([w, t]) => w + MARK[t]).join(' ');
const of = (n, ts) => new Set([...tier].filter(([w, t]) => w.length === n && ts.includes(t)).map(([w]) => w));
const js = f => path.join(ROOT, 'js/lexicon', f);
const NOTE = '/* Made by npm run dict:train. Do not edit by hand: change scripts/lexicon/data and train again. */\n';
const pack = lens => lens.map(n => `${n}:'${listOf(n)}'`).join(',\n');

const compounds = buildCompounds({ tier, feats, blocked, vulgar, report });
const ladders = buildLadders({ of, before, report });

writeText(js('core.js'), `'use strict';\n${NOTE}/* Last character: 2 = everyday, 1 = familiar, 0 = accepted but never shown, none = accepted. */\nconst LEXICON={words:{\n${pack([3, 4, 5])}\n}};`);
writeText(js('long.js'), `'use strict';\n${NOTE}Object.assign(LEXICON.words,{\n${pack([6, 7, 8])}\n});`);
writeText(js('compounds.js'), `'use strict';\n${NOTE}/* first word:second words, most familiar first; 1 = familiar enough to build puzzles from. accidents = one word, not a pair. */\nLEXICON.compounds='${compounds.text}';\nLEXICON.accidents='${compounds.accidents}';`);
writeText(js('ladders.js'), `'use strict';\n${NOTE}/* Word Ripple ladders per level: start, goal, fewest steps. */\nLEXICON.ladders={\n${ladders.map((l, i) => `${i}:'${l.join(' ')}'`).join(',\n')}\n};`);
writeText(path.join(ROOT, 'backend/src/shared/lexicon-rules.ts'), `// Made by npm run dict:train. Do not edit by hand.
/* slurs: refused everywhere */
export const BLOCKED_WORDS = '${[...blocked].sort().join(' ')}';
/* words our sources lean towards without being sure: a small push for the online lookup */
export const LIKELY_WORDS = '${likely.sort().join(' ')}';`);

report.words = Object.fromEntries([3, 4, 5, 6, 7, 8].map(n => [n, Object.fromEntries(['endpoint', 'common', 'accepted', 'rude'].map(t => [t, of(n, [t]).size]))]));
report.likely = likely.length;
writeText(data('report.json'), JSON.stringify(report, null, 1));
console.log(JSON.stringify(report, null, 1));
if (report.common.precision < 0.9 || report.endpoint.precision < 0.8) { console.error('The model shows too many words people do not know.'); process.exitCode = 1; }

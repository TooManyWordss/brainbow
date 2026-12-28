#!/usr/bin/env node
/* npm run dict:eval: an independent judge of the word lists and of the games that use them.
     --fast  under a minute: every list, ladder and bank word, and a sample of trains, deals and hints
     (none)  the same, with ten times as many trains and deals and a hint run on many more ladders
   It shares no code with the pipeline or with grader.js. It works out every distance, pair and rival again, and plays the
   real games to see what they do with a word. (KIT was in the word list, but Word Ripple itself refused it.)
   Writes data/eval.json. Exits 1 when a check marked FAIL finds anything; "look" lines are only worth reading. */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { brotliCompressSync, gunzipSync } from 'node:zlib';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '../..');
const FAST = process.argv.includes('--fast'), START = Date.now();
const TRAINS = FAST ? 200 : 2000, DEALS = FAST ? 300 : 3000, HINT_RUNS = FAST ? 10 : 100;
const read = f => readFileSync(path.join(ROOT, f), 'utf8');
const notes = f => read('scripts/lexicon/data/' + f).split(/\r?\n/).map(l => l.trim()).filter(l => l && !l.startsWith('#'));
const wordsOf = f => new Set(notes(f).join(' ').toUpperCase().split(/\s+/).filter(Boolean));

/* What each level promises. Written out again on purpose: a change in a game or in the pipeline has to be made here too. */
const RIPPLE = [[3, 4, 4], [4, 5, 6], [4, 7, 8], [5, 5, 6], [5, 6, 7]]; /* letters, fewest steps, most steps */
const TRAIN = [[4, 2, 3, 6], [5, 1, 3, 6], [6, 1, 3, 7], [7, 1, 3, 8], [8, 1, 3, 8]]; /* words to guess, letters shown, shortest, longest */
const CARDS = [6, 9, 12, 15, 16], MIN_LADDERS = 300;
const BUDGET = { core: 35, long: 175, compounds: 50, ladders: 20 }; /* KB after brotli */

const checks = [];
/* bad: one short text for each failure */
function check(name, count, bad, soft){
  const list = [...new Set(bad)];
  checks.push({ name, hard: !soft, ok: !list.length, checked: count, failed: list.length, examples: list.slice(0, 100) });
}
const share = (a, b) => b ? (100 * a / b).toFixed(1) + '%' : 'none';

/* ---------- the app's files in a sandbox, with a stand-in for the page ---------- */
let seed = 1;
const rand = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
const rnd = n => Math.floor(rand() * n), noop = () => {};
const shuffle = a => { const o = [...a]; for (let i = o.length; i > 1;) { const j = rnd(i--); [o[i], o[j]] = [o[j], o[i]]; } return o; };
function node(){
  const kids = {};
  return { innerHTML: '', textContent: '', value: '', dataset: {}, style: {}, isConnected: true, classList: { add: noop, remove: noop, toggle: noop, contains: () => false },
    setAttribute: noop, removeAttribute: noop, focus: noop, blur: noop, contains: () => false,
    querySelector: s => (kids[s] ||= node()), querySelectorAll: s => s === '.lll' ? Array.from({ length: 12 }, node) : [] };
}
const seen = {}; /* what the game being played last said or set up */
const box = {
  GEN: {}, IMPL: {}, rnd, shuffle, pick: a => a[rnd(a.length)], diffLv: () => 0, dayNo: () => 0,
  window: {}, document: { activeElement: null }, navigator: { onLine: false }, setTimeout: noop, clearTimeout: noop, cancelAnimationFrame: noop, requestAnimationFrame: noop,
  gPaused: false, gStage: 'play', gSession: 1, pips: noop, sfx: noop, tone: noop, gMsg: () => '', gBar: () => '', gPts: () => '', gClean: noop, gCancel: noop, gDrag: noop,
  gLater: f => { f(); }, gOn: (t, type, f) => { if (type === 'keydown') seen.key = f; }, gHint: f => { seen.hint = f; }, hintShow: (el, text) => { seen.said = text; },
  stageClear: (title, sub, next) => { seen.title = title; next(); }, showResult: n => { seen.score = n; }, $: s => seen.el.querySelector(s),
};
vm.createContext(box);
for (const f of ['lexicon/core', 'lexicon/long', 'lexicon/compounds', 'lexicon/ladders', 'dictionary', 'games/anagram-data', 'games/loop-data', 'games/ripple', 'games/anagram', 'games/loop', 'games/chain', 'games/link'])
  vm.runInContext(read(`js/${f}.js`), box, { filename: f + '.js' });
const { LEXICON: LEX, WORD_DICT: DICT, SWAP_WORDS: SWAP, LOOP_PUZZLES: LOOPS, chainLinked } = vm.runInContext('({ LEXICON, WORD_DICT, SWAP_WORDS, LOOP_PUZZLES, chainLinked })', box);
/* a game only looks a word up when it does not accept it by itself */
let asked = [];
DICT.verify = w => { asked.push(w); return new Promise(noop); };
function play(game, puzzle){
  for (const k of Object.keys(seen)) delete seen[k];
  asked = []; seen.el = node(); box.IMPL[game](seen.el, puzzle);
  return seen.el;
}
const press = (el, data) => el.onclick({ target: { closest: () => ({ dataset: data }) } });

/* ---------- the lists, read again from the raw files ---------- */
const tier = new Map(), broken = [];
for (const [len, text] of Object.entries(LEX.words)) for (const s of text.split(' ')) {
  const m = /^([A-Z]+)([012]?)$/.exec(s);
  if (!m || m[1].length !== +len || tier.has(m[1])) broken.push(`${len}: "${s}"`); else tier.set(m[1], m[2]);
}
const LENGTHS = [3, 4, 5, 6, 7, 8], all = [...tier.keys()], shown = w => tier.get(w) === '1' || tier.get(w) === '2';
for (const n of LENGTHS) if (!LEX.words[n]) broken.push(`no words with ${n} letters`);
check('Word files are well formed', all.length, broken);

const pairs = new Map(), allPairs = [], badPairs = []; /* word -> Map(next word -> familiar enough for puzzles) */
for (const row of LEX.compounds.split(';')) {
  const [a, rest] = row.split(':'), m = new Map();
  if (pairs.has(a)) badPairs.push(`${a} has two rows`);
  for (const s of (rest || '').split(' ')) {
    if (!/^[A-Z]{2,12}1?$/.test(s) || !/^[A-Z]{2,12}$/.test(a)) { badPairs.push(`"${a}:${s}"`); continue; }
    const b = s.replace('1', ''); m.set(b, s !== b); allPairs.push([a, b, s !== b]);
  }
  pairs.set(a, m);
}
const linked = (a, b) => !!pairs.get(a)?.has(b), familiar = (a, b) => !!pairs.get(a)?.get(b);
check('Pair file is well formed', allPairs.length, badPairs);

const blocked = wordsOf('blocked.txt'), vulgar = wordsOf('vulgar.txt'), before = wordsOf('accepted-before.txt');
const rude = w => blocked.has(w) || vulgar.has(w) || tier.get(w) === '0';
{
  const bad = [], sets = Object.fromEntries(LENGTHS.map(n => [n, ['endpoints', 'common', 'polite', 'accepted'].map(t => DICT.words(n, t))]));
  for (const n of LENGTHS) for (let i = 0; i < 3; i++) for (const w of sets[n][i]) if (!sets[n][i + 1].has(w)) bad.push(`${w} is in list ${i + 1} but not in the wider one`);
  for (const w of all) {
    const t = tier.get(w), S = sets[w.length];
    if (!S || !S[3].has(w) || !DICT.has(w)) bad.push(`${w} is shipped but refused`);
    else if (S[2].has(w) !== (t !== '0') || S[1].has(w) !== shown(w) || S[0].has(w) !== (t === '2') || DICT.isCommon(w) !== shown(w) || DICT.isEndpoint(w) !== (t === '2')) bad.push(`${w} is in the wrong tier`);
  }
  for (const [a, b, p] of allPairs) if (!DICT.hasCompound(a, b) || !chainLinked(a, b) || DICT.isPlayable(a, b) !== p) bad.push(`${a} + ${b} is read differently`);
  check('Tiers nest, and the app reads them as shipped', all.length + allPairs.length, bad);
}

/* ---------- words with a known answer ---------- */
const golden = notes('golden.txt').map(l => l.split(/\s+/));
{
  const WANT = {
    common: w => !DICT.has(w) ? 'refused' : !DICT.isCommon(w) ? 'accepted but not familiar' : '',
    yes: w => !DICT.has(w) ? 'refused' : tier.get(w) === '0' ? 'treated as rude' : '',
    rude: w => !DICT.has(w) ? 'refused' : tier.get(w) !== '0' ? shown(w) ? 'shown in puzzles' : 'not marked rude' : '',
    no: w => DICT.has(w) ? shown(w) ? 'accepted and shown in puzzles' : 'accepted' : '',
  };
  check('Golden words', golden.length, golden.map(([w, want]) => { const e = WANT[want] ? WANT[want](w) : 'has an unknown answer in golden.txt'; return e && `${w} (${want}) is ${e}`; }).filter(Boolean));
}
check('Nothing accepted before is lost', before.size, [...before].filter(w => !blocked.has(w) && !DICT.has(w)));
{
  const bad = [...blocked].filter(w => DICT.has(w) || tier.has(w));
  for (const [a, b] of allPairs) if ([a, b, a + b].some(w => blocked.has(w))) bad.push(`pair ${a} + ${b}`);
  for (const l of Object.values(SWAP)) for (const w of l.split(/[ /]/)) if (blocked.has(w)) bad.push(`${w} in Letter Swap`);
  for (const l of LOOPS.flat()) for (const w of l.toUpperCase().match(/[A-Z]+/g)) if (blocked.has(w)) bad.push(`${w} in Letter Loop`);
  check('Slurs are refused everywhere', blocked.size, bad);
}

/* ---------- Word Ripple ---------- */
const nextTo = new Map(); /* accepted words one letter away, for 3 to 5 letters */
for (const w of all) if (w.length < 6) {
  const out = [];
  for (let i = 0; i < w.length; i++) for (let c = 65; c < 91; c++) { const x = w.slice(0, i) + String.fromCharCode(c) + w.slice(i + 1); if (x !== w && tier.has(x)) out.push(x); }
  nextTo.set(w, out);
}
/* fewest steps from a word to all others, through the words that pass the test */
function climb(from, ok, max){
  const d = new Map([[from, 0]]); let row = [from];
  for (let n = 1; n <= max && row.length; n++) { const next = []; for (const w of row) for (const x of nextTo.get(w) || []) if (!d.has(x) && ok(x)) { d.set(x, n); next.push(x); } row = next; }
  return d;
}
const ladders = RIPPLE.map((_, lv) => (LEX.ladders[lv] || '').split(' ').filter(Boolean));
{
  const ends = [], steps = [], band = [], twice = [], few = [], cache = new Map();
  const from = a => { if (!cache.has(a)) cache.set(a, [climb(a, () => true, 9), climb(a, shown, 9)]); return cache.get(a); };
  RIPPLE.forEach(([len, lo, hi], lv) => {
    const used = new Set();
    if (ladders[lv].length < MIN_LADDERS) few.push(`level ${lv} has ${ladders[lv].length}`);
    for (const s of ladders[lv]) {
      const m = /^([A-Z]+)(\d+)$/.exec(s), a = m ? m[1].slice(0, len) : '', b = m ? m[1].slice(len) : '', n = m ? +m[2] : 0, id = `level ${lv} ${a} > ${b}`;
      if (b.length !== len) { band.push(`level ${lv} "${s}" does not have ${len} letter words`); continue; }
      for (const w of [a, b]) if (tier.get(w) !== '2' || !DICT.isEndpoint(w) || rude(w)) ends.push(`${id}: ${w}`);
      const [any, known] = from(a).map(d => d.get(b));
      if (any !== n || known !== n) steps.push(`${id} says ${n}, shortest is ${any ?? 'over 9'}, with familiar words ${known ?? 'over 9'}`);
      if (!(any >= lo && any <= hi)) band.push(`${id} takes ${any ?? 'over 9'} steps, not ${lo} to ${hi}`);
      const key = [a, b].sort().join(' '); if (used.has(key)) twice.push(id); used.add(key);
    }
  });
  const n = ladders.flat().length;
  check('Ladders start and end on everyday words', n, ends);
  check('Best is the true fewest steps', n, steps);
  check('Ladders fit their level', n, band);
  check('No ladder comes twice', n, twice);
  check(`At least ${MIN_LADDERS} ladders a level`, n, few);
}
const type = (el, w) => el.oninput({ target: { closest: () => ({ dataset: { i: 0 }, value: w }) } });
{
  /* one ladder for each word: start next to it and type it. The goal is never the word itself, which a game may always let in */
  const typed = (from, w) => { const el = play('ripple', { f: from, t: 'Q'.repeat(w.length), par: 1 }); type(el, w); return el.querySelector('[data-wrs]').innerHTML.includes('Steps <b>1</b>') && !asked.length; };
  const bad = [], can = all.filter(w => nextTo.get(w)?.length);
  for (const w of can) if (!typed(nextTo.get(w)[0], w)) bad.push(w);
  check('Word Ripple itself takes every accepted word', can.length, bad);
  const slipped = [], no = [...blocked, ...golden.filter(g => g[1] === 'no').map(g => g[0])].filter(w => w.length < 6 && !tier.has(w));
  for (const w of no) if (typed('Q' + w.slice(1), w)) slipped.push(w);
  check('Word Ripple itself refuses slurs and nonsense', no.length, slipped);
}
{
  const bad = []; let runs = 0;
  RIPPLE.forEach(([len], lv) => { for (const s of shuffle(ladders[lv]).slice(0, HINT_RUNS)) {
    const f = s.slice(0, len), t = s.slice(len, 2 * len), par = +s.slice(2 * len), el = play('ripple', { len, f, t, par }), route = [f]; runs++;
    if (!el.querySelector('[data-wrs]').innerHTML.includes(`Best <b>${par}</b>`)) bad.push(`${f} > ${t} does not show Best ${par}`);
    while (seen.score === undefined && route.length <= par) {
      const go = seen.hint(); if (typeof go !== 'function') break;
      go(); const w = /→ ([A-Z]+) /.exec(seen.said)?.[1]; if (!w) break;
      if (rude(w)) bad.push(`${f} > ${t} hints at ${w}`);
      route.push(w); type(el, w);
    }
    if (seen.title !== 'Perfect ladder!') bad.push(`hints do not reach Best: ${route.join(' ')}`);
  } });
  check('Following the hints gives a perfect ladder', runs, bad);
}

/* ---------- Word Train ---------- */
{
  const bad = [], dull = new Set(); let made = 0, other = 0, finish = 0, open = 0, rows = 0; const stuck = [];
  TRAIN.forEach(([guess, show, min, max], lv) => {
    const fits = w => w.length >= min && w.length <= max;
    for (let k = 0; k < TRAINS; k++) {
      seed = 7919 * k + lv; const { words, show: shows } = box.GEN.chain(lv), id = `level ${lv} ${words.join(' ')}`; made++; dull.add(words.join(' '));
      if (words.length !== guess + 1 || shows !== show) bad.push(`${id}: wrong size`);
      if (new Set(words).size !== words.length) bad.push(`${id}: a word comes twice`);
      words.forEach((w, i) => {
        if (!fits(w) || rude(w)) bad.push(`${id}: ${w} does not belong here`);
        if (i && !linked(words[i - 1], w)) bad.push(`${id}: ${words[i - 1]} + ${w} is not a pair`);
      });
      /* a player answers something else that is right: can the rest still be laid from there? */
      for (let i = 1; i < words.length; i++) {
        const w = words[i], start = w.slice(0, Math.min(show, w.length - 1)), done = words.slice(0, i), rest = words.slice(i + 1); rows++;
        const alts = [...pairs.get(words[i - 1])?.keys() || []].filter(x => x !== w && x.length === w.length && x.startsWith(start) && !done.includes(x));
        if (alts.length) open++;
        for (const x of alts) {
          let tries = 4000;
          const used = new Set([...done, x]), lead = (at, left) => {
            if (!left) return true;
            for (const [y, p] of pairs.get(at) || []) if (p && fits(y) && !used.has(y)) { if (--tries < 0) return false; used.add(y); if (lead(y, left - 1)) return true; used.delete(y); }
            return false;
          };
          other++;
          if (!rest.length || (!rest.includes(x) && linked(x, rest[0])) || lead(x, rest.length)) finish++; else stuck.push(`${words[i - 1]} + ${x} (planned ${w})`);
        }
      }
    }
  });
  check('Trains are made of real pairs', made, bad);
  check(`Trains go on after another right answer: ${share(finish, other)} of ${other}; ${share(open, rows)} of rows have one`, other, stuck, true);
  check(`Trains differ: ${dull.size} of ${made}`, made, dull.size < made / 2 ? ['more than half are repeats'] : [], true);
}

/* ---------- Link Logic ---------- */
{
  const either = new Map(), add = (a, b, p) => { if (!either.has(a)) either.set(a, new Map()); either.get(a).set(b, p || !!either.get(a).get(b)); };
  for (const [a, b, p] of allPairs) { add(a, b, p); add(b, a, p); }
  /* the shipped pairs leave out many real ones, so decoys are also held against everything the pipeline was given */
  const given = new Set([...notes('pairs-curated.txt'), ...notes('pair-labels.txt').filter(l => !/ X X$/.test(l))].map(l => l.split(/\s+/).slice(0, 2).join(' ')));
  for (const l of gunzipSync(readFileSync(path.join(HERE, 'data/wordnet-pairs.tsv.gz'))).toString().toUpperCase().split('\n')) given.add(l.split('\t').slice(0, 2).join(' '));
  const goes = (x, y) => given.has(`${x} ${y}`) || given.has(`${y} ${x}`);
  const bad = [], hidden = [], rivals = [], maybe = [], unknown = []; let made = 0, doubtful = 0, double = 0;
  CARDS.forEach((size, lv) => { for (let k = 0; k < DEALS; k++) {
    seed = 104729 * k + lv; const { a, cards } = box.GEN.link(lv, { pickRandom: true }), own = cards.filter(c => c.ok).map(c => c.w); made++;
    if (cards.length !== size || own.length !== 3 || new Set(cards.map(c => c.w)).size !== size) bad.push(`level ${lv} ${a}: wrong cards`);
    for (const c of cards) {
      if (rude(c.w)) bad.push(`${a}: ${c.w} is rude`);
      if (!c.ok && (linked(c.w, a) || linked(a, c.w))) bad.push(`${a}: decoy ${c.w} goes with it`);
      else if (!c.ok && goes(c.w, a)) hidden.push(`${a}: ${c.w}`);
      if (c.ok && !linked(c.w, a) && !linked(a, c.w)) unknown.push(`${c.w} and ${a}`);
    }
    const hits = new Map();
    for (const c of cards) for (const [w, p] of either.get(c.w) || []) { if (!hits.has(w)) hits.set(w, []); hits.get(w).push([c.w, p]); }
    let odd = false, clash = false;
    for (const [w, h] of hits) {
      const real = l => l.length >= 3 && w !== a && !(l.length === 3 && l.every(x => own.includes(x)));
      const sure = h.filter(x => x[1]).map(x => x[0]), any = h.map(x => x[0]);
      if (real(sure)) { clash = true; rivals.push(`${a}: ${w} joins ${sure.sort().join(', ')}`); }
      else if (real(any) && shown(w)) { odd = true; maybe.push(`${a}: ${w} joins ${any.sort().join(', ')}`); }
    }
    if (clash) double++;
    if (odd) doubtful++;
  } });
  check('Decoys do not go with the answer', made, bad);
  check(`No other word joins three cards: ${share(double, made)} of deals`, made, rivals);
  check(`Another word joins three cards by less familiar pairs: ${share(doubtful, made)} of deals`, made, maybe, true);
  check('Decoys that go with the answer in WordNet or our pair files', made, hidden, true);
  check('Clues the pair list does not know', made, unknown, true);
}

/* ---------- Letter Swap and Letter Loop ---------- */
const key = w => [...w].sort().join(''), sameLetters = new Map();
for (const w of all) { const k = key(w); if (!sameLetters.has(k)) sameLetters.set(k, []); sameLetters.get(k).push(w); }
{
  const bad = [], refused = [], plain = []; let n = 0, tried = 0;
  for (const [len, text] of Object.entries(SWAP)) for (const entry of text.split(' ')) {
    const ok = entry.split('/'), w = ok[0];
    for (const x of ok) { n++; if (!DICT.has(x)) bad.push(`${x} is refused`); if (x.length !== +len || key(x) !== key(w)) bad.push(`${x} does not have the letters of ${w}`); }
    if (!shown(w) && !rude(w)) plain.push(w);
    const tiles = [...w].map((c, i) => ({ c, i }));
    for (const x of sameLetters.get(key(w)) || []) {
      const el = play('anagram', { words: [{ w, ok, tiles, gold: [] }], final: { w, ok, tiles } }), left = tiles.slice(); tried++;
      for (const c of x) press(el, { t: left.splice(left.findIndex(t => t.c === c), 1)[0].i });
      if (asked.length || !String(seen.title).includes(x)) refused.push(`${x} for ${w}`);
    }
  }
  check('Letter Swap answers are accepted', n, bad);
  check('Letter Swap itself takes every accepted anagram', tried, refused);
  check('Letter Swap answers that are not familiar', n, plain, true);
}
{
  const bad = [], refused = [], plain = []; let n = 0, tried = 0;
  for (const raw of LOOPS.flat()) {
    const [grid, bonus] = raw.toUpperCase().split('|').map(s => (s.match(/[A-Z]+/g) || [])), wheel = grid.reduce((a, b) => b.length > a.length ? b : a);
    const spells = w => { const l = [...wheel]; return [...w].every(c => { const i = l.indexOf(c); return i >= 0 && l.splice(i, 1); }); };
    for (const w of [...grid, ...bonus || []]) { n++; if (!DICT.has(w) && !blocked.has(w)) bad.push(`${w} is refused`); if (!spells(w)) bad.push(`${w} cannot be spelled from ${wheel}`); }
    for (const w of grid) if (!shown(w) && !rude(w)) plain.push(w);
    /* every other word the wheel spells, then the crossword itself */
    const extra = [], seenKeys = new Set();
    for (let m = 1; m < 1 << wheel.length; m++) { const k = key([...wheel].filter((_, i) => m >> i & 1)); if (k.length > 2 && !seenKeys.has(k)) { seenKeys.add(k); extra.push(...(sameLetters.get(k) || []).filter(w => !grid.includes(w))); } }
    const el = play('loop', { raw, letters: [...wheel] }), enter = w => { for (const c of [...w, 'Enter']) seen.key({ key: c, preventDefault: noop }); };
    for (const w of extra) enter(w);
    tried += extra.length; refused.push(...asked);
    if (+el.querySelector('#llx').textContent !== extra.length) refused.push(`${wheel} counts ${el.querySelector('#llx').textContent} of ${extra.length} bonus words`);
    for (const w of grid) enter(w);
    if (seen.score !== 100) refused.push(`${wheel} cannot be finished`);
  }
  check('Letter Loop words are accepted', n, bad);
  check('Letter Loop itself takes every accepted word', tried, refused);
  check('Letter Loop crossword words that are not familiar', n, plain, true);
}

/* ---------- rude words ---------- */
{
  const bad = [...vulgar].filter(shown);
  for (const s of ladders.flat()) for (const w of [s.slice(0, (s.length - 1) / 2), s.slice((s.length - 1) / 2, -1)]) if (vulgar.has(w)) bad.push(`${w} on a ladder`);
  for (const [a, b, p] of allPairs) if (p && [a, b, a + b].some(rude)) bad.push(`pair ${a} + ${b}`);
  /* hints give these letter by letter */
  for (const l of Object.values(SWAP)) for (const e of l.split(' ')) { const w = e.split('/')[0]; if (rude(w)) bad.push(`${w} is a Letter Swap answer`); }
  LOOPS.forEach((l, lv) => { for (const raw of l) for (const w of raw.split('|')[0].toUpperCase().match(/[A-Z]+/g)) if (rude(w)) bad.push(`${w} is in a Letter Loop crossword, level ${lv}`); });
  check('Rude words are never shown', vulgar.size, bad);
  /* RETARD is blocked, but what about RETARDED? Many of these are innocent, so a person decides:
     the ones golden.txt calls yes or common are not listed again */
  const near = [], fine = new Set(golden.filter(g => g[1] === 'yes' || g[1] === 'common').map(g => g[0]));
  for (const r of [...blocked, ...vulgar]) if (r.length > 2) for (const base of [r, r + r.at(-1), r.replace(/E$/, ''), r.replace(/Y$/, 'I')]) for (const end of ['S', 'ES', 'ED', 'D', 'ER', 'ERS', 'ING', 'INGS', 'Y', 'IER', 'IEST', 'ISH']) { const w = base + end; if (shown(w) && !rude(w) && !fine.has(w)) near.push(`${w} (${r})`); }
  check('Shown words made from a rude one', all.length, near, true);
}

/* ---------- size and model quality ---------- */
const sizes = Object.fromEntries(Object.keys(BUDGET).map(f => [f, +(brotliCompressSync(read(`js/lexicon/${f}.js`)).length / 1024).toFixed(1)]));
check('Files fit their size budget', 4, Object.entries(BUDGET).filter(([f, kb]) => sizes[f] > kb).map(([f, kb]) => `${f}.js is ${sizes[f]} KB, the budget is ${kb} KB`));
let model = null;
if (existsSync(path.join(HERE, 'data/report.json'))) {
  const r = JSON.parse(read('scripts/lexicon/data/report.json')), stale = [];
  for (const n of LENGTHS) for (const [t, mark] of [['endpoint', '2'], ['common', '1'], ['accepted', ''], ['rude', '0']]) { const has = all.filter(w => w.length === n && tier.get(w) === mark).length; if (r.words?.[n]?.[t] !== has) stale.push(`${n} letters ${t}: report ${r.words?.[n]?.[t]}, shipped ${has}`); }
  check('report.json describes these lists', 24, stale, true);
  const q = m => m && { precision: m.precision, recall: m.recall, heldOut: m.heldOut, wronglyShown: m.wronglyShown };
  model = { labels: r.labels, heldOut: r.heldOut, agreement: r.agreement, common: q(r.common), endpoint: q(r.endpoint), real: q(r.real) };
}

/* ---------- the answer ---------- */
const failed = checks.filter(c => c.hard && !c.ok);
writeFileSync(path.join(HERE, 'data/eval.json'), JSON.stringify({ mode: FAST ? 'fast' : 'full', passed: !failed.length, sizesKB: sizes, model, checks }, null, 1) + '\n');
console.log(`Word lists, ${FAST ? 'fast' : 'full'} check: ${all.length} words, ${allPairs.length} pairs, ${ladders.flat().length} ladders\n`);
for (const c of checks) console.log(`${c.ok ? 'ok  ' : c.hard ? 'FAIL' : 'look'} ${String(c.checked).padStart(7)}  ${c.name}${c.ok ? '' : ` (${c.failed})`}`);
console.log(`\nSizes after brotli: ${Object.entries(sizes).map(([f, kb]) => `${f} ${kb} of ${BUDGET[f]} KB`).join(', ')}`);
if (model) {
  const pc = x => x == null ? '?' : Math.round(x * 100) + '%';
  console.log(`Model on ${model.heldOut} held-out words: ${['common', 'endpoint', 'real'].filter(k => model[k]).map(k => `${k} precision ${pc(model[k].precision)}, recall ${pc(model[k].recall)}`).join('; ')}`);
  if (model.agreement) console.log(`Labellers agree on ${pc(model.agreement.exact)} of words (kappa ${model.agreement.kappa}), and on whether to show one ${pc(model.agreement.onShowing)}`);
}
for (const c of checks) if (!c.ok) { const n = c.hard ? 25 : 12; console.log(`\n${c.hard ? 'FAIL' : 'look'}: ${c.name}\n  ${c.examples.slice(0, n).join('\n  ')}${c.failed > n ? `\n  and ${c.failed - n} more` : ''}`); }
if (FAST) console.log(`\nFast mode: ${TRAINS} trains, ${DEALS} deals and ${HINT_RUNS} hint runs a level. Run without --fast for ten times as many.`);
console.log(`\n${failed.length ? `${failed.length} checks FAILED` : 'All checks passed'} in ${((Date.now() - START) / 1000).toFixed(1)} s`);
process.exitCode = failed.length ? 1 : 0;

#!/usr/bin/env node
/* npm run dict:review: what players typed that the shipped lists did not know, as lines to paste into the data files.
     BRAINBOW_API=https://... BRAINBOW_ADMIN_KEY=... npm run dict:review
     npm run dict:review -- saved.json      the same from a saved answer of GET /v1/admin/dictionary/review
   It only prints. Lines that start with # were never confirmed: take the # away when the word or pair is real. */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const stop = msg => { console.error(msg); process.exit(1); };

async function load(){
  const file = process.argv[2];
  if (file) { try { return JSON.parse(readFileSync(file, 'utf8')); } catch (e) { stop(`Could not read ${file}: ${e.message}`); } }
  const api = process.env.BRAINBOW_API, key = process.env.BRAINBOW_ADMIN_KEY;
  const missing = [!api && 'BRAINBOW_API (such as https://api.example.com)', !key && 'BRAINBOW_ADMIN_KEY'].filter(Boolean);
  if (missing.length) stop(`Set ${missing.join(' and ')} first, or give a saved JSON file: npm run dict:review -- saved.json`);
  let url; try { url = new URL(api.replace(/\/+$/, '') + '/v1/admin/dictionary/review'); } catch { stop('BRAINBOW_API is not a web address.'); }
  if (url.protocol !== 'https:' && !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) stop('BRAINBOW_API must start with https://, so the key is not sent in the open.');
  /* a redirect could carry the key to another server */
  const res = await fetch(url, { headers: { 'X-Admin-Key': key, Accept: 'application/json' }, redirect: 'error', signal: AbortSignal.timeout(20000) })
    .catch(() => stop(`Could not reach ${url.host}.`));
  if (res.status === 401 || res.status === 403) stop('The server refused the admin key.');
  if (!res.ok) stop(`The server answered ${res.status}.`);
  return res.json().catch(() => stop('The server did not answer with JSON.'));
}

const answer = await load();
if (!Array.isArray(answer?.missed) || !Array.isArray(answer?.learned)) stop('This is not a review: "missed" and "learned" lists are expected.');

/* leave out what the shipped lists or the data files already settle */
const box = vm.createContext({});
for (const f of ['core', 'long', 'compounds']) vm.runInContext(readFileSync(path.join(HERE, `../../js/lexicon/${f}.js`), 'utf8'), box);
const LEX = vm.runInContext('LEXICON', box);
const lines = f => existsSync(path.join(HERE, 'data', f)) ? readFileSync(path.join(HERE, 'data', f), 'utf8').split(/\r?\n/).filter(l => l && !l.startsWith('#')) : [];
const known = new Set([...Object.values(LEX.words).join(' ').replace(/[012]/g, '').split(' '),
  ...['modern.txt', 'blocked.txt'].flatMap(lines).join(' ').split(/\s+/), ...lines('overrides.txt').map(l => l.split(/\s+/)[0]),
  ...['pair-labels.txt', 'pairs-curated.txt', 'pairs-refused.txt', 'accidents.txt'].flatMap(lines).map(l => l.split(/\s+/).slice(0, 2).join(' '))]);
for (const row of LEX.compounds.split(';')) { const [a, bs] = row.split(':'); for (const b of bs.split(' ')) known.add(`${a} ${b.replace('1', '')}`); }

const files = { 'modern.txt': new Map(), 'pair-labels.txt': new Map(), 'overrides.txt': new Map() };
let settled = 0, long = 0, odd = 0;
/* the same entry can be there once for each verdict: add them up, and one confirmation is enough */
function put(entry, sure, count){
  const e = String(entry ?? '').trim().toUpperCase(), pair = /^[A-Z]{2,12} [A-Z]{2,12}$/.test(e);
  if (!pair && !/^[A-Z]{3,15}$/.test(e)) { odd++; return; } /* players type anything */
  if (known.has(e)) { settled++; return; }
  if (!pair && e.length > 8) { long++; return; }
  const f = files[pair ? 'pair-labels.txt' : sure || files['modern.txt'].has(e) ? 'modern.txt' : 'overrides.txt'], old = f.get(e);
  f.set(e, { sure: sure || !!old?.sure, n: (Number(count) || 0) + (old?.n || 0) });
}
/* learned first, so a word that was also missed joins its confirmed line */
for (const r of answer.learned) if (r.status !== 'blocked') put(r.entry, r.status === 'active', r.count);
for (const r of answer.missed) put(r.entry, false, r.count);

const GROUPS = [[100, '100 times or more'], [20, '20 to 99 times'], [5, '5 to 19 times'], [0, 'fewer than 5 times']];
const WHAT = {
  'modern.txt': [e => e, 'words an online lookup confirmed'],
  'pair-labels.txt': [e => `${e} A A`, 'pairs. A A = accepted; change it to E E when everybody knows the pair, or X X when it is not one'],
  'overrides.txt': [e => `${e} accepted`, 'words nobody could confirm. Change accepted to refused to settle it the other way'],
};
let total = 0;
for (const [f, map] of Object.entries(files)) {
  if (!map.size) continue;
  total += map.size;
  const [line, what] = WHAT[f], rows = [...map].sort((a, b) => b[1].n - a[1].n || (a[0] < b[0] ? -1 : 1));
  console.log(`\n===== data/${f}: ${what} =====`);
  let top = Infinity;
  for (const [min, text] of GROUPS) {
    const g = rows.filter(([, v]) => v.n >= min && v.n < top); top = min;
    if (g.length) console.log(`# tried ${text}\n${g.map(([e, v]) => (v.sure ? '' : '# ') + line(e)).join('\n')}`);
  }
}
console.log(`\n${total ? `${total} to look at` : 'Nothing new to look at'}. Left out: ${settled} already settled, ${long} longer than 8 letters (the app ships none), ${odd} not a word or pair.`);
if (total) console.log('After pasting, run npm run dict:train and npm run dict:eval.');

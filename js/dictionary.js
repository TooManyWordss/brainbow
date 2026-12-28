'use strict';
/* ---------- Word Dictionary: one word list for every word game ----------
   Three separate questions, never mixed up (mixing them is how KIT was once refused):
     has(word)         may a player use it?           every real word we know, plain or rare
     isCommon(word)    may a hint or a puzzle show it? familiar words only, nothing rude
     isEndpoint(word)  may a puzzle start or end on it? the most familiar ones
   The lists are trained offline by scripts/lexicon (npm run dict:train) and live in js/lexicon/*.js.
   A word we do not know is looked up by our own server (verify), which learns it for everyone. When it cannot be looked
   up the answer is 'unknown', and an unknown word must never cost the player anything.
   Learned words are only ever accepted. Puzzles, Best and grading use the shipped lists, so everyone gets the same day. */
const WORD_DICT = (function(){
  const STORE_KEY  = 'brainbow_learned_dict_v2';
  const OLD_KEY    = 'brainbow_learned_dict_v1';
  const REJECT_KEY = 'brainbow_rejected_dict_v2';
  const MAX_LEARNED = 3000, MAX_REJECT = 500;
  const REJECT_TTL = 24 * 60 * 60 * 1000;
  const LOOKUP_MS  = 4000;
  const SYNC_COOLDOWN_MS = 5 * 60 * 1000;
  const WORD_RE = /^[A-Z]{3,15}$/, PART_RE = /^[A-Z]{2,12}$/, SAME_RE = /^(.)\1+$/;

  const LEX = typeof LEXICON !== 'undefined' ? LEXICON : { words: {} };
  const norm = w => String(w || '').trim().toUpperCase();
  const pairKey = (a, b) => norm(a) + ' ' + norm(b);

  /* ---- shipped lists. Each word carries its tier as a last character: KID2 = start or goal, KIT1 = familiar, KIR = accepted, ARSE0 = accepted but never shown ---- */
  const lists = {};
  function list(len){
    if (lists[len]) return lists[len];
    const src = LEX.words && LEX.words[len];
    const out = { accepted: new Set(), polite: new Set(), common: new Set(), endpoints: new Set() };
    if (!src) return out; /* not loaded yet: do not remember an empty list */
    for (const s of src.split(' ')) {
      const t = s.charCodeAt(s.length - 1), tier = t === 50 ? 2 : t === 49 ? 1 : 0, w = t < 65 ? s.slice(0, -1) : s;
      out.accepted.add(w);
      if (t !== 48) out.polite.add(w);
      if (tier) out.common.add(w);
      if (tier === 2) out.endpoints.add(w);
    }
    return (lists[len] = out);
  }

  /* ---- the long words (6 to 8 letters) are a separate file, fetched when the app is idle or a game needs them ---- */
  let longLoad = null;
  const isLoaded = len => !(len >= 6 && len <= 8) || !!(LEX.words && LEX.words[len]);
  function ready(len){
    if (isLoaded(len == null ? 6 : len)) return Promise.resolve(true);
    if (longLoad) return longLoad;
    if (typeof document === 'undefined' || !document.createElement) return Promise.resolve(false);
    longLoad = new Promise(done => {
      const s = document.createElement('script');
      s.src = 'js/lexicon/long.js'; s.async = true;
      s.onload = () => done(isLoaded(6));
      s.onerror = () => { s.remove(); longLoad = null; done(false); }; /* a later call tries again */
      document.head.appendChild(s);
    });
    return longLoad;
  }

  /* ---- compounds: a -> Map(b -> true when it is familiar enough to build puzzles from) ---- */
  let pairMap = null, accidentSet = null;
  function pairs(){
    if (pairMap) return pairMap;
    pairMap = new Map();
    for (const row of String(LEX.compounds || '').split(';')) {
      const i = row.indexOf(':'); if (i < 0) continue;
      const m = new Map();
      for (const s of row.slice(i + 1).split(' ')) { const p = s.endsWith('1'); m.set(p ? s.slice(0, -1) : s, p); }
      pairMap.set(row.slice(0, i), m);
    }
    return pairMap;
  }
  /* CAR + PET spells CARPET but is not "car pet": real words that only look like a pair */
  function isAccident(a, b){
    if (!accidentSet) accidentSet = new Set(String(LEX.accidents || '').split(';'));
    return accidentSet.has(pairKey(a, b));
  }

  /* ---- what this device has learned ---- */
  let store = { rev: 0, words: {}, pairs: {}, blocked: [] };
  let blocked = new Set();
  const rejected = Object.create(null); /* word or "A B" -> when it was refused */
  let saveT = null, saveRejT = null;

  const cleanMeta = m => ({
    def: m && typeof m.def === 'string' ? m.def.slice(0, 140) : '',
    pos: m && typeof m.pos === 'string' ? m.pos.slice(0, 24) : '',
    at: Number(m && m.at) || Date.now()
  });
  function readJson(key){ try { const v = JSON.parse(localStorage.getItem(key) || 'null'); return v && typeof v === 'object' ? v : null; } catch (e) { return null; } }
  function loadStore(){
    const v2 = readJson(STORE_KEY);
    if (v2) {
      store.rev = Number(v2.rev) || 0;
      for (const k of Object.keys(v2.words || {})) if (WORD_RE.test(k)) store.words[k] = cleanMeta(v2.words[k]);
      for (const k of Object.keys(v2.pairs || {})) if (/^[A-Z]{2,12} [A-Z]{2,12}$/.test(k)) store.pairs[k] = Number(v2.pairs[k]) || Date.now();
      if (Array.isArray(v2.blocked)) store.blocked = v2.blocked.filter(k => typeof k === 'string');
    } else {
      /* words learned before the lists covered every length */
      const v1 = readJson(OLD_KEY);
      if (v1) for (const k of Object.keys(v1)) if (WORD_RE.test(k)) store.words[k] = cleanMeta(v1[k]);
    }
    blocked = new Set(store.blocked);
    const r = readJson(REJECT_KEY), now = Date.now();
    if (r) for (const k of Object.keys(r)) if (now - Number(r[k]) < REJECT_TTL) rejected[k] = Number(r[k]);
  }
  function saveNow(){
    clearTimeout(saveT); saveT = null;
    const trim = (o, at) => { const ks = Object.keys(o); if (ks.length > MAX_LEARNED) ks.sort((a, b) => at(o[a]) - at(o[b])).slice(0, ks.length - MAX_LEARNED).forEach(k => delete o[k]); };
    trim(store.words, m => m.at); trim(store.pairs, t => t);
    try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); localStorage.removeItem(OLD_KEY); } catch (e) {}
  }
  function saveRejectedNow(){
    clearTimeout(saveRejT); saveRejT = null;
    const now = Date.now(), ks = Object.keys(rejected).filter(k => { const ok = now - rejected[k] < REJECT_TTL; if (!ok) delete rejected[k]; return ok; });
    if (ks.length > MAX_REJECT) ks.sort((a, b) => rejected[b] - rejected[a]).slice(MAX_REJECT).forEach(k => delete rejected[k]);
    try { localStorage.setItem(REJECT_KEY, JSON.stringify(rejected)); } catch (e) {}
  }
  function saveSoon(){ clearTimeout(saveT); saveT = setTimeout(saveNow, 300); }
  function reject(k){ rejected[k] = Date.now(); clearTimeout(saveRejT); saveRejT = setTimeout(saveRejectedNow, 300); }
  const wasRejected = k => rejected[k] && Date.now() - rejected[k] < REJECT_TTL;

  /* ---- questions the games ask ---- */
  function shipped(W){ return W.length >= 3 && W.length <= 8 && list(W.length).accepted.has(W); }
  function has(word){
    const W = norm(word);
    return !blocked.has(W) && (shipped(W) || !!store.words[W]);
  }
  const tierHas = (word, tier) => { const W = norm(word); return !blocked.has(W) && list(W.length)[tier].has(W); };
  const isCommon = word => tierHas(word, 'common');
  const isEndpoint = word => tierHas(word, 'endpoints');
  const words = (len, tier) => list(len)[tier || 'accepted'];

  function hasCompound(a, b){
    const A = norm(a), B = norm(b), k = A + ' ' + B;
    if (blocked.has(k)) return false;
    const m = pairs().get(A);
    return !!(m && m.has(B)) || !!store.pairs[k];
  }
  const isPlayable = (a, b) => { const m = pairs().get(norm(a)); return !!(m && m.get(norm(b))); };
  /* what can follow a word, most familiar first. tier 'playable' (default) or 'accepted' */
  function nextOf(a, tier){
    const m = pairs().get(norm(a)); if (!m) return [];
    const out = []; for (const [b, p] of m) if (p || tier === 'accepted') out.push(b);
    return out;
  }

  /* the same backwards: what can come before a word */
  let before = null;
  function prevOf(b){
    if (!before) { before = new Map(); for (const [a, m] of pairs()) for (const [x, p] of m) if (p) before.set(x, (before.get(x) || []).concat(a)); }
    return before.get(norm(b)) || [];
  }
  /* every word a train can start from */
  const pairStarts = () => [...pairs()].filter(([, m]) => [...m.values()].some(Boolean)).map(([a]) => a);

  /* ---- asking our server ---- */
  function getJson(path, ms){
    const base = typeof apiBase === 'function' ? apiBase() : '';
    if (!base || typeof fetch !== 'function') return Promise.resolve(null);
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return Promise.resolve(null);
    const ctl = typeof AbortController === 'function' ? new AbortController() : null;
    const t = ctl ? setTimeout(() => ctl.abort(), ms) : 0;
    return fetch(base + path, { headers: { Accept: 'application/json' }, signal: ctl ? ctl.signal : undefined })
      .then(r => r.ok ? r.json() : null).catch(() => null).then(d => { clearTimeout(t); return d; });
  }
  const answer = (status, more) => Object.assign({ status, valid: status === 'valid', learned: false, def: '', pos: '' }, more);
  /* older servers answer with valid/offline only */
  const statusOf = r => !r ? 'unknown' : r.status || (typeof r.valid !== 'boolean' || r.offline ? 'unknown' : r.valid ? 'valid' : 'invalid');

  const inFlight = new Map();
  function once(key, run){
    if (inFlight.has(key)) return inFlight.get(key);
    const p = run().finally(() => inFlight.delete(key));
    inFlight.set(key, p);
    return p;
  }

  /* a word nobody could confirm (Wiktionary was away) counts this once and is not remembered */
  const keep = r => !(r.source === 'online' && r.learned === false);
  /* -> {status:'valid'|'invalid'|'unknown', valid, learned, def, pos}. Only 'invalid' may cost points. */
  function verify(word, gameId){
    const W = norm(word);
    if (!WORD_RE.test(W) || SAME_RE.test(W) || blocked.has(W)) return Promise.resolve(answer('invalid'));
    if (has(W)) return Promise.resolve(answer('valid', { def: definition(W) }));
    return once(W, async () => {
      /* a file that never arrives must not keep the player waiting */
      if (!isLoaded(W.length)) await Promise.race([ready(W.length), new Promise(done => setTimeout(done, LOOKUP_MS))]);
      if (has(W)) return answer('valid', { def: definition(W) });
      if (wasRejected(W)) return answer('invalid');
      const r = await getJson('/v1/dictionary/check?word=' + W + (gameId ? '&game=' + encodeURIComponent(gameId) : ''), LOOKUP_MS);
      const st = statusOf(r);
      if (st === 'valid') {
        if (keep(r)) learn(W, { def: r.definition, pos: r.partOfSpeech });
        return answer('valid', { learned: true, def: r.definition || '', pos: r.partOfSpeech || '' });
      }
      if (st === 'invalid' && !isLoaded(W.length)) return answer('unknown'); /* without our own list we cannot say no */
      if (st === 'invalid') reject(W);
      return answer(st);
    });
  }
  /* the same for a pair; 'accident' is a real word that is not made of these two (CAR + PET) */
  function verifyCompound(a, b, gameId){
    const A = norm(a), B = norm(b), k = A + ' ' + B;
    if (!PART_RE.test(A) || !PART_RE.test(B) || blocked.has(k)) return Promise.resolve(answer('invalid'));
    if (hasCompound(A, B)) return Promise.resolve(answer('valid'));
    if (isAccident(A, B)) return Promise.resolve(answer('accident'));
    if (wasRejected(k)) return Promise.resolve(answer('invalid'));
    return once(k, async () => {
      const r = await getJson('/v1/dictionary/check?a=' + A + '&b=' + B + (gameId ? '&game=' + encodeURIComponent(gameId) : ''), LOOKUP_MS);
      const st = statusOf(r);
      if (st === 'valid') { if (keep(r)) { store.pairs[k] = Date.now(); saveSoon(); } return answer('valid', { learned: true }); }
      if (st === 'invalid') reject(k);
      return answer(st);
    });
  }

  function learn(word, meta){
    const W = norm(word);
    if (!WORD_RE.test(W) || SAME_RE.test(W) || blocked.has(W)) return false;
    const isNew = !has(W);
    delete rejected[W];
    if (!shipped(W)) { store.words[W] = cleanMeta(meta); saveSoon(); }
    return isNew;
  }
  function definition(word){ const m = store.words[norm(word)]; return m ? m.def : ''; }

  /* words and pairs other players' lookups have taught the server, and any an admin has since blocked */
  let syncP = null, syncedAt = 0;
  function syncLearned(force){
    if (syncP) return syncP;
    if (!force && syncedAt && Date.now() - syncedAt < SYNC_COOLDOWN_MS) return Promise.resolve(0);
    syncP = getJson('/v1/dictionary/learned?since=' + store.rev, 6000).then(r => {
      if (!r) return 0;
      syncedAt = Date.now();
      let added = 0;
      for (const e of (Array.isArray(r.words) ? r.words : [])) {
        const W = norm(e && e.word || e);
        if (!WORD_RE.test(W) || SAME_RE.test(W)) continue;
        blocked.delete(W); delete rejected[W];
        if (!shipped(W) && !store.words[W]) { store.words[W] = cleanMeta({ def: e.definition, pos: e.partOfSpeech }); added++; }
      }
      for (const e of (Array.isArray(r.compounds) ? r.compounds : [])) {
        const k = pairKey(e && e[0], e && e[1]); blocked.delete(k); delete rejected[k];
        if (!store.pairs[k]) { store.pairs[k] = Date.now(); added++; }
      }
      for (const w of (Array.isArray(r.removedWords) ? r.removedWords : [])) { const W = norm(w); blocked.add(W); delete store.words[W]; }
      for (const e of (Array.isArray(r.removedCompounds) ? r.removedCompounds : [])) { const k = pairKey(e && e[0], e && e[1]); blocked.add(k); delete store.pairs[k]; }
      store.blocked = [...blocked];
      if (Number(r.rev) >= 0 && r.rev != null) store.rev = Number(r.rev);
      saveSoon();
      return added;
    }).finally(() => { syncP = null; });
    return syncP;
  }

  loadStore();
  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('online', () => { syncLearned(false); });
    window.addEventListener('pagehide', () => { if (saveT) saveNow(); if (saveRejT) saveRejectedNow(); });
    window.addEventListener('load', () => { if (typeof requestIdleCallback === 'function') requestIdleCallback(() => ready(), { timeout: 8000 }); else setTimeout(ready, 4000); });
  }

  return { ready, has, isCommon, isEndpoint, words, verify, hasCompound, isPlayable, isAccident, nextOf, prevOf, pairStarts, verifyCompound, learn, syncLearned, definition,
    learnedCount: () => Object.keys(store.words).length };
})();

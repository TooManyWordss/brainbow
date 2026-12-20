'use strict';
/* ---------- Word Dictionary & Online Learning ----------
   Combines a comprehensive built-in English 4-letter dictionary (~5,470 words from
   ENABLE1 + TWL06 + SOWPODS + Brainbow curated words) with live multi-book online
   dictionary verification (Brainbow API -> Free Dictionary API, Wiktionary English,
   Datamuse/WordNet) and persistent local learning so unfamiliar real words are
   accepted and remembered forever — even offline. */
const WORD_DICT = (function(){
  const LEARNED_KEY = 'brainbow_learned_dict_v1';
  const REJECT_KEY  = 'brainbow_rejected_dict_v1';
  const MAX_LEARNED = 2000;
  const MAX_REJECT  = 500;
  const REJECT_TTL  = 24 * 60 * 60 * 1000; /* 24h negative cache */
  const LOOKUP_MS   = 3500;

  const VALID_RE    = /^[A-Z]{4}$/;
  const SAME4_RE    = /^(.)\1{3}$/;
  const ALLOWED_POS = new Set([
    'noun','verb','adjective','adverb','interjection','preposition',
    'conjunction','pronoun','determiner','numeral','particle','article'
  ]);
  const CORE_POS    = new Set(['noun','verb','adjective','adverb']);
  const BAD_DEF_RE  = /\b(misspelling|initialism|acronym|abbreviation|letter-case form|symbol)\s+(of|for)\b|^letter\s+of\b|^a\s+letter\s+of\b/i;
  const ALT_CAPS_RE = /\b[Aa]lternative\s+(?:case|letter-case|spelling)\s+(?:form\s+)?of\s+[A-Z]{2,}\b/;

  /* Build the base offline Set from WORD_DICT_BASE_STR + curated DICT */
  const baseWords = new Set();
  if (typeof WORD_DICT_BASE_STR === 'string' && WORD_DICT_BASE_STR) {
    const parts = WORD_DICT_BASE_STR.split(' ');
    for (let i = 0; i < parts.length; i++) {
      if (VALID_RE.test(parts[i])) baseWords.add(parts[i]);
    }
  }
  if (typeof DICT !== 'undefined' && DICT && typeof DICT.forEach === 'function') {
    DICT.forEach(w => { if (VALID_RE.test(w)) baseWords.add(w); });
  }

  /* Live set of all known valid words (base + locally learned + synced community words) */
  const allWords = new Set(baseWords);
  /* word -> { def, pos, src, at } */
  const learnedMeta = Object.create(null);
  /* word -> timestamp ms */
  const rejectedCache = Object.create(null);
  /* word -> Promise (deduplicates concurrent lookups) */
  const inFlight = new Map();
  let syncLearnedPromise = null;
  let lastSyncLearnedAt = 0;
  const SYNC_COOLDOWN_MS = 5 * 60 * 1000;
  let persistLearnedT = null;
  let persistRejectedT = null;

  function loadStorage(){
    try {
      const raw = localStorage.getItem(LEARNED_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          Object.keys(parsed).forEach(k => {
            const w = String(k || '').toUpperCase();
            if (!VALID_RE.test(w)) return;
            const entry = parsed[k];
            learnedMeta[w] = (entry && typeof entry === 'object') ? {
              def: typeof entry.def === 'string' ? entry.def.slice(0, 140) : '',
              pos: typeof entry.pos === 'string' ? entry.pos.slice(0, 24) : '',
              src: typeof entry.src === 'string' ? entry.src.slice(0, 40) : 'online',
              at:  Number(entry.at) || Date.now()
            } : { def: '', pos: '', src: 'online', at: Date.now() };
            allWords.add(w);
          });
        }
      }
    } catch (e) {}

    try {
      const rawR = localStorage.getItem(REJECT_KEY);
      if (rawR) {
        const parsedR = JSON.parse(rawR);
        const now = Date.now();
        if (parsedR && typeof parsedR === 'object') {
          Object.keys(parsedR).forEach(k => {
            const w = String(k || '').toUpperCase();
            const ts = Number(parsedR[k]);
            if (VALID_RE.test(w) && isFinite(ts) && now - ts < REJECT_TTL) {
              rejectedCache[w] = ts;
            }
          });
        }
      }
    } catch (e) {}
  }

  function persistLearnedNow(){
    clearTimeout(persistLearnedT); persistLearnedT = null;
    try {
      const keys = Object.keys(learnedMeta);
      if (keys.length > MAX_LEARNED) {
        keys.sort((a, b) => (learnedMeta[a].at || 0) - (learnedMeta[b].at || 0));
        const drop = keys.slice(0, keys.length - MAX_LEARNED);
        for (let i = 0; i < drop.length; i++) {
          delete learnedMeta[drop[i]];
          if (!baseWords.has(drop[i])) allWords.delete(drop[i]);
        }
      }
      localStorage.setItem(LEARNED_KEY, JSON.stringify(learnedMeta));
    } catch (e) {}
  }
  function persistLearned(){
    clearTimeout(persistLearnedT);
    persistLearnedT = setTimeout(persistLearnedNow, 300);
  }

  function persistRejectedNow(){
    clearTimeout(persistRejectedT); persistRejectedT = null;
    try {
      const now = Date.now();
      const allKeys = Object.keys(rejectedCache);
      const validKeys = [];
      for (let i = 0; i < allKeys.length; i++) {
        const k = allKeys[i];
        if (now - rejectedCache[k] < REJECT_TTL) validKeys.push(k);
        else delete rejectedCache[k];
      }
      if (validKeys.length > MAX_REJECT) {
        validKeys.sort((a, b) => rejectedCache[b] - rejectedCache[a]);
        for (let i = MAX_REJECT; i < validKeys.length; i++) delete rejectedCache[validKeys[i]];
        validKeys.length = MAX_REJECT;
      }
      const out = Object.create(null);
      for (let i = 0; i < validKeys.length; i++) out[validKeys[i]] = rejectedCache[validKeys[i]];
      localStorage.setItem(REJECT_KEY, JSON.stringify(out));
    } catch (e) {}
  }
  function persistRejected(){
    clearTimeout(persistRejectedT);
    persistRejectedT = setTimeout(persistRejectedNow, 300);
  }

  function normWord(word){
    return String(word || '').trim().toUpperCase();
  }

  function stripHtml(s){
    return String(s || '')
      .replace(/<[^>]+>/g, '')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/&quot;/gi, '"')
      .replace(/&#39;/gi, "'")
      .replace(/\s+/g, ' ')
      .trim();
  }

  function cleanDefForCheck(raw){
    return stripHtml(raw).replace(/^(?:\([^)]*\)\s*)+/, '').trim();
  }

  function isValidDefinitionText(raw){
    const full = stripHtml(raw);
    const cleaned = cleanDefForCheck(full);
    if (!cleaned || cleaned.length < 3) return false;
    if (BAD_DEF_RE.test(cleaned) || BAD_DEF_RE.test(full)) return false;
    if (ALT_CAPS_RE.test(full)) return false;
    return true;
  }

  function fetchJsonWithTimeout(url, ms){
    const ctl = typeof AbortController === 'function' ? new AbortController() : null;
    const t = ctl ? setTimeout(() => ctl.abort(), ms || LOOKUP_MS) : 0;
    return fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: ctl ? ctl.signal : undefined
    }).then(res => {
      clearTimeout(t);
      if (res.status === 404) return { ok: true, status: 404, data: null };
      if (!res.ok) return { ok: false, status: res.status, data: null };
      return res.json().then(
        data => ({ ok: true, status: res.status, data }),
        () => ({ ok: false, status: res.status, data: null })
      );
    }).catch(() => {
      clearTimeout(t);
      return { ok: false, status: 0, data: null };
    });
  }

  /* Book 1: Free Dictionary API (dictionaryapi.dev) */
  async function checkDictionaryApi(lower){
    const r = await fetchJsonWithTimeout('https://api.dictionaryapi.dev/api/v2/entries/en/' + encodeURIComponent(lower), LOOKUP_MS);
    if (!r.ok) return { responded: false, hit: null };
    if (!Array.isArray(r.data)) return { responded: true, hit: null };
    for (let i = 0; i < r.data.length; i++) {
      const entry = r.data[i];
      if (!entry || String(entry.word || '').toLowerCase() !== lower) continue;
      const meanings = Array.isArray(entry.meanings) ? entry.meanings : [];
      for (let j = 0; j < meanings.length; j++) {
        const m = meanings[j];
        const pos = String((m && m.partOfSpeech) || '').toLowerCase();
        if (!ALLOWED_POS.has(pos)) continue;
        const defs = Array.isArray(m.definitions) ? m.definitions : [];
        for (let k = 0; k < defs.length; k++) {
          const d = defs[k] && defs[k].definition;
          if (isValidDefinitionText(d)) {
            return { responded: true, hit: { src: 'dictionaryapi', pos, def: stripHtml(d).slice(0, 120) } };
          }
        }
      }
    }
    return { responded: true, hit: null };
  }

  /* Book 2: Wiktionary English REST Definitions API */
  async function checkWiktionary(lower){
    const r = await fetchJsonWithTimeout('https://en.wiktionary.org/api/rest_v1/page/definition/' + encodeURIComponent(lower), LOOKUP_MS);
    if (!r.ok) return { responded: false, hit: null };
    const enList = r.data && Array.isArray(r.data.en) ? r.data.en : null;
    if (!enList) return { responded: true, hit: null };
    for (let i = 0; i < enList.length; i++) {
      const sec = enList[i];
      const pos = String((sec && sec.partOfSpeech) || '').toLowerCase();
      if (!ALLOWED_POS.has(pos)) continue;
      const defs = Array.isArray(sec.definitions) ? sec.definitions : [];
      for (let j = 0; j < defs.length; j++) {
        const d = defs[j] && defs[j].definition;
        if (isValidDefinitionText(d)) {
          return { responded: true, hit: { src: 'wiktionary', pos, def: stripHtml(d).slice(0, 120) } };
        }
      }
    }
    return { responded: true, hit: null };
  }

  /* Book 3: Datamuse (WordNet + Wiktionary + Google Books lexicons) */
  async function checkDatamuse(lower){
    const r = await fetchJsonWithTimeout('https://api.datamuse.com/words?sp=' + encodeURIComponent(lower) + '&md=dp&max=5', LOOKUP_MS);
    if (!r.ok) return { responded: false, hit: null };
    if (!Array.isArray(r.data)) return { responded: true, hit: null };
    const item = r.data.find(x => x && String(x.word || '').toLowerCase() === lower);
    if (!item || !Array.isArray(item.defs) || !item.defs.length) return { responded: true, hit: null };
    const tags = Array.isArray(item.tags) ? item.tags : [];
    if (tags.includes('prop') && !tags.some(t => t === 'n' || t === 'v' || t === 'adj' || t === 'adv')) {
      return { responded: true, hit: null };
    }
    const posMap = { n: 'noun', v: 'verb', adj: 'adjective', adv: 'adverb' };
    for (let i = 0; i < item.defs.length; i++) {
      const raw = String(item.defs[i] || '');
      const tab = raw.indexOf('\t');
      const code = tab > 0 ? raw.slice(0, tab).toLowerCase() : '';
      const defTxt = tab > 0 ? raw.slice(tab + 1) : raw;
      if (isValidDefinitionText(defTxt)) {
        return { responded: true, hit: { src: 'datamuse', pos: posMap[code] || 'word', def: stripHtml(defTxt).slice(0, 120) } };
      }
    }
    return { responded: true, hit: null };
  }

  /* Query Brainbow backend first when configured (shares learned words across all players) */
  async function checkBackend(W){
    if (typeof apiBase !== 'function') return null;
    const base = apiBase();
    if (!base) return null;
    const r = await fetchJsonWithTimeout(base + '/v1/dictionary/check?word=' + encodeURIComponent(W), LOOKUP_MS);
    if (r.status === 429) return { rateLimited: true };
    if (!r.ok || !r.data || typeof r.data.valid !== 'boolean') return null;
    return r.data;
  }

  /* Direct multi-book online lookup fallback (works even without backend API) */
  async function queryOnlineBooks(W){
    const lower = W.toLowerCase();
    const results = await Promise.all([
      checkDictionaryApi(lower),
      checkWiktionary(lower),
      checkDatamuse(lower)
    ]);
    let responded = 0;
    const hits = [];
    for (let i = 0; i < results.length; i++) {
      if (results[i].responded) responded++;
      if (results[i].hit) hits.push(results[i].hit);
    }
    if (responded === 0) {
      return { valid: false, offline: true };
    }
    let accepted = false;
    if (hits.length >= 2) {
      accepted = true;
    } else if (hits.length === 1) {
      const h = hits[0];
      if (responded === 1) {
        accepted = (h.src === 'dictionaryapi' || h.src === 'wiktionary');
      } else {
        accepted = (h.src === 'dictionaryapi' || h.src === 'wiktionary') && CORE_POS.has(h.pos);
      }
    }
    if (!accepted) {
      return { valid: false, offline: false };
    }
    const best = hits.find(h => h.src === 'dictionaryapi') || hits.find(h => h.src === 'wiktionary') || hits[0];
    return {
      valid: true,
      offline: false,
      def: best.def,
      pos: best.pos,
      source: hits.map(h => h.src).join('+')
    };
  }

  function has(word){
    return allWords.has(normWord(word));
  }

  function isCommon(word){
    const W = normWord(word);
    return typeof DICT !== 'undefined' && DICT ? DICT.has(W) : baseWords.has(W);
  }

  function learn(word, meta){
    const W = normWord(word);
    if (!VALID_RE.test(W) || SAME4_RE.test(W)) return false;
    const wasKnown = allWords.has(W);
    allWords.add(W);
    delete rejectedCache[W];
    const m = meta && typeof meta === 'object' ? meta : {};
    if (!baseWords.has(W) || m.def) {
      learnedMeta[W] = {
        def: typeof m.def === 'string' ? m.def.slice(0, 140) : (learnedMeta[W] ? learnedMeta[W].def : ''),
        pos: typeof m.pos === 'string' ? m.pos.slice(0, 24) : (learnedMeta[W] ? learnedMeta[W].pos : ''),
        src: typeof m.source === 'string' ? m.source.slice(0, 40) : (typeof m.src === 'string' ? m.src.slice(0, 40) : 'online'),
        at:  Date.now()
      };
      persistLearned();
    }
    return !wasKnown;
  }

  function getDefinition(word){
    const W = normWord(word);
    return (learnedMeta[W] && learnedMeta[W].def) ? learnedMeta[W].def : '';
  }

  function verify(word){
    const W = normWord(word);
    if (!VALID_RE.test(W) || SAME4_RE.test(W)) {
      return Promise.resolve({ valid: false, learned: false, offline: false });
    }
    if (allWords.has(W)) {
      return Promise.resolve({ valid: true, learned: false, offline: false, source: 'local', def: getDefinition(W) });
    }
    const rejAt = rejectedCache[W];
    if (rejAt && Date.now() - rejAt < REJECT_TTL) {
      return Promise.resolve({ valid: false, learned: false, offline: false, cached: true });
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return Promise.resolve({ valid: false, learned: false, offline: true });
    }
    if (inFlight.has(W)) return inFlight.get(W);

    const p = (async () => {
      try {
        /* 1. Try Brainbow backend dictionary service first (globally shared learning) */
        const remote = await checkBackend(W);
        if (remote) {
          if (remote.rateLimited) {
            return { valid: false, learned: false, offline: true, rateLimited: true };
          }
          if (remote.valid) {
            learn(W, {
              def: remote.definition || '',
              pos: remote.partOfSpeech || '',
              source: Array.isArray(remote.sources) ? remote.sources.join('+') : (remote.source || 'online')
            });
            return {
              valid: true,
              learned: true,
              offline: false,
              def: remote.definition || '',
              pos: remote.partOfSpeech || '',
              source: remote.source || 'online'
            };
          }
          if (!remote.offline) {
            rejectedCache[W] = Date.now();
            persistRejected();
            return { valid: false, learned: false, offline: false };
          }
        }

        /* 2. Fallback: query multiple public English dictionary APIs directly */
        const direct = await queryOnlineBooks(W);
        if (direct.valid) {
          learn(W, { def: direct.def, pos: direct.pos, source: direct.source });
          return {
            valid: true,
            learned: true,
            offline: false,
            def: direct.def || '',
            pos: direct.pos || '',
            source: direct.source || 'online'
          };
        }
        if (!direct.offline) {
          rejectedCache[W] = Date.now();
          persistRejected();
        }
        return { valid: false, learned: false, offline: !!direct.offline };
      } finally {
        inFlight.delete(W);
      }
    })();

    inFlight.set(W, p);
    return p;
  }

  /* Pull community-learned words from backend silently on boot / reconnect (deduplicated + 5-min cooldown) */
  async function syncLearned(force){
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return 0;
    if (typeof apiBase !== 'function') return 0;
    const base = apiBase();
    if (!base) return 0;
    if (syncLearnedPromise) return syncLearnedPromise;
    if (!force && lastSyncLearnedAt && Date.now() - lastSyncLearnedAt < SYNC_COOLDOWN_MS) return 0;
    syncLearnedPromise = (async () => {
      try {
        const r = await fetchJsonWithTimeout(base + '/v1/dictionary/learned', 6000);
        if (!r.ok || !r.data || !Array.isArray(r.data.words)) return 0;
        lastSyncLearnedAt = Date.now();
        let added = 0;
        for (let i = 0; i < r.data.words.length; i++) {
          const entry = r.data.words[i];
          const w = typeof entry === 'string' ? normWord(entry) : normWord(entry && entry.word);
          if (!VALID_RE.test(w) || SAME4_RE.test(w)) continue;
          if (!allWords.has(w)) {
            allWords.add(w);
            added++;
          }
          if (!baseWords.has(w) && !learnedMeta[w]) {
            learnedMeta[w] = {
              def: (entry && typeof entry.definition === 'string') ? entry.definition.slice(0, 140) : '',
              pos: (entry && typeof entry.partOfSpeech === 'string') ? entry.partOfSpeech.slice(0, 24) : '',
              src: 'community',
              at:  Date.now()
            };
          }
        }
        if (added > 0) persistLearned();
        return added;
      } finally {
        syncLearnedPromise = null;
      }
    })();
    return syncLearnedPromise;
  }

  loadStorage();

  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('online', () => { syncLearned(false).catch(() => {}); });
    window.addEventListener('pagehide', () => {
      if (persistLearnedT) persistLearnedNow();
      if (persistRejectedT) persistRejectedNow();
    });
  }

  return {
    has,
    isCommon,
    verify,
    learn,
    syncLearned,
    getDefinition,
    all: () => allWords,
    size: () => allWords.size,
    baseSize: () => baseWords.size,
    learnedCount: () => Object.keys(learnedMeta).length
  };
})();

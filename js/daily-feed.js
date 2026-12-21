'use strict';
/* ---------- daily puzzle feed (offline-first frozen daily rounds) ----------
   Fetches pre-generated, graded, frozen daily puzzle packages from GET /v1/daily/:date.
   - Caches up to 10 days in localStorage so offline play and instant opens work seamlessly.
   - Prefetches tomorrow in the background so local midnight transitions have zero latency.
   - If the server is unreachable or unconfigured, returns null and js/game.js seamlessly
     falls back to the exact same deterministic client-side generator (zero drift). */

const DAILY_FEED = (() => {
  const STORE_KEY = 'brainbow_daily_feed_v1';
  const MAX_DAYS = 10;
  const STALE_TODAY_MS = 10 * 60 * 1000; /* revalidate today at most every 10 min */
  let mem = null;
  const inflight = Object.create(null);

  function loadStore() {
    if (mem) return mem;
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.v === 1 && parsed.days && typeof parsed.days === 'object') {
          mem = parsed;
          return mem;
        }
      }
    } catch (_) {}
    mem = { v: 1, days: {} };
    return mem;
  }

  function saveStore() {
    const store = loadStore();
    /* Keep the most recent MAX_DAYS entries, always prioritizing today & tomorrow */
    const keys = Object.keys(store.days);
    if (keys.length > MAX_DAYS) {
      const today = typeof todayStr === 'function' ? todayStr() : '';
      const tomorrow = typeof addDays === 'function' && today ? addDays(today, 1) : '';
      const ranked = keys.sort((a, b) => {
        if (a === today) return -1;
        if (b === today) return 1;
        if (a === tomorrow) return -1;
        if (b === tomorrow) return 1;
        return (store.days[b].fetchedAt || 0) - (store.days[a].fetchedAt || 0);
      });
      for (let i = MAX_DAYS; i < ranked.length; i++) {
        delete store.days[ranked[i]];
      }
    }
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(store));
    } catch (_) {
      /* Storage quota full: trim to just today & tomorrow and retry once */
      try {
        const today = typeof todayStr === 'function' ? todayStr() : '';
        const tomorrow = typeof addDays === 'function' && today ? addDays(today, 1) : '';
        const keep = {};
        if (today && store.days[today]) keep[today] = store.days[today];
        if (tomorrow && store.days[tomorrow]) keep[tomorrow] = store.days[tomorrow];
        store.days = keep;
        localStorage.setItem(STORE_KEY, JSON.stringify(store));
      } catch (__) {}
    }
  }

  function validDate(d) {
    return typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d);
  }

  function getDay(date) {
    if (!validDate(date)) return null;
    const store = loadStore();
    return store.days[date] || null;
  }

  function get(date, gameId) {
    const day = getDay(date);
    if (!day || !day.puzzles || typeof day.puzzles !== 'object') return null;
    const entry = day.puzzles[gameId];
    if (!entry || typeof entry !== 'object') return null;
    return entry;
  }

  function levelOf(date, gameId) {
    const entry = get(date, gameId);
    return entry && Number.isInteger(entry.level) ? entry.level : null;
  }

  function hasDay(date) {
    const day = getDay(date);
    return !!(day && day.puzzles && Object.keys(day.puzzles).length > 0);
  }

  async function fetchDay(date, opts) {
    if (!validDate(date)) return null;
    if (typeof apiBase !== 'function') return null;
    const base = apiBase();
    if (!base) return null;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return null;

    const force = !!(opts && opts.force);
    const cached = getDay(date);
    const today = typeof todayStr === 'function' ? todayStr() : '';

    /* Past frozen days never change; avoid unnecessary network calls */
    if (!force && cached && cached.puzzles && Object.keys(cached.puzzles).length > 0) {
      if (today && date < today) return cached;
      if (Date.now() - (cached.fetchedAt || 0) < STALE_TODAY_MS) return cached;
    }

    if (inflight[date]) return inflight[date];

    const p = (async () => {
      const headers = {
        'X-Brainbow-Platform': (typeof NATIVE !== 'undefined' && NATIVE && NATIVE.platform) ? NATIVE.platform : 'web',
        'X-Brainbow-Version': '1.2.0',
      };
      if (cached && cached.etag) {
        headers['If-None-Match'] = cached.etag;
      }

      const ctl = typeof AbortController === 'function' ? new AbortController() : null;
      const timer = ctl ? setTimeout(() => ctl.abort(), 10000) : 0;
      try {
        const res = await fetch(base + '/v1/daily/' + encodeURIComponent(date), {
          method: 'GET',
          headers,
          signal: ctl ? ctl.signal : undefined,
        });
        if (res.status === 304 && cached) {
          cached.fetchedAt = Date.now();
          saveStore();
          return cached;
        }
        if (!res.ok) return cached || null;
        const ct = (res.headers && res.headers.get('content-type')) || '';
        if (ct.indexOf('application/json') < 0) return cached || null;
        const data = await res.json();
        if (!data || !data.puzzles || typeof data.puzzles !== 'object') return cached || null;

        const store = loadStore();
        const etag = (res.headers && res.headers.get('etag')) || '';
        store.days[date] = {
          date,
          etag,
          fetchedAt: Date.now(),
          puzzles: data.puzzles,
        };
        saveStore();
        return store.days[date];
      } catch (_) {
        return cached || null;
      } finally {
        if (timer) clearTimeout(timer);
        delete inflight[date];
      }
    })();

    inflight[date] = p;
    return p;
  }

  function ensureDay(date, opts) {
    return fetchDay(date, opts).catch(() => null);
  }

  function prefetch(date) {
    if (!validDate(date)) return;
    /* Defer prefetch slightly so boot/rendering stays snappy */
    const run = () => { fetchDay(date).catch(() => null); };
    if (typeof requestIdleCallback === 'function') {
      requestIdleCallback(run, { timeout: 3000 });
    } else {
      setTimeout(run, 800);
    }
  }

  function boot() {
    const today = typeof todayStr === 'function' ? todayStr() : '';
    if (!today) return;
    ensureDay(today);
    if (typeof playDate === 'string' && playDate && playDate !== today) {
      ensureDay(playDate);
    }
    if (typeof addDays === 'function') {
      prefetch(addDays(today, 1));
    }
  }

  function onNewDay(newToday) {
    if (!validDate(newToday)) return;
    ensureDay(newToday, { force: true });
    if (typeof addDays === 'function') {
      prefetch(addDays(newToday, 1));
    }
  }

  function clear() {
    mem = { v: 1, days: {} };
    try { localStorage.removeItem(STORE_KEY); } catch (_) {}
  }

  return {
    boot,
    onNewDay,
    ensureDay,
    prefetch,
    get,
    getDay,
    levelOf,
    hasDay,
    clear,
  };
})();

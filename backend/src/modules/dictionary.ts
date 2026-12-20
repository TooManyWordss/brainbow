import { createHash } from 'node:crypto';
import { Hono } from 'hono';
import { pool } from '../db/pool.js';
import { BASE_FOUR_LETTER_WORDS } from '../shared/dictionary-words.js';

const WORD_RE = /^[A-Z]{4}$/;
const SAME4_RE = /^(.)\1{3}$/;
const LOOKUP_TIMEOUT_MS = 3500;
const NEGATIVE_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_NEGATIVE_ENTRIES = 5_000;
const LEARNED_WORD_TTL_MS = 5 * 60 * 1000;
const MAX_LEARNED_WORD_ENTRIES = 5_000;
const LEARNED_LIST_TTL_MS = 60_000;
const LOOKUP_FLUSH_INTERVAL_MS = 10_000;
const MAX_CONCURRENT_ONLINE_LOOKUPS = 20;

class AsyncSemaphore {
  private active = 0;
  private readonly queue: Array<() => void> = [];

  constructor(private readonly maxConcurrent: number) {}

  async run<T>(fn: () => Promise<T>): Promise<T> {
    if (this.active >= this.maxConcurrent) {
      await new Promise<void>((resolve) => this.queue.push(resolve));
    }
    this.active += 1;
    try {
      return await fn();
    } finally {
      this.active -= 1;
      const next = this.queue.shift();
      if (next) next();
    }
  }
}

function etagMatches(ifNoneMatch: string | undefined, etag: string): boolean {
  if (!ifNoneMatch) return false;
  if (ifNoneMatch.trim() === '*') return true;
  return ifNoneMatch
    .split(',')
    .map((part) => part.trim().replace(/^W\//i, ''))
    .includes(etag);
}

interface CachedLearnedWord {
  word: string;
  partOfSpeech: string;
  definition: string;
  sources: string[];
  expiresAt: number;
}

interface CachedLearnedList {
  body: {
    count: number;
    words: Array<{ word: string; partOfSpeech: string; definition: string }>;
  };
  etag: string;
  expiresAt: number;
}

const ALLOWED_POS = new Set([
  'noun',
  'verb',
  'adjective',
  'adverb',
  'interjection',
  'preposition',
  'conjunction',
  'pronoun',
  'determiner',
  'numeral',
  'particle',
  'article',
]);
const CORE_POS = new Set(['noun', 'verb', 'adjective', 'adverb']);
const BAD_DEF_RE =
  /\b(misspelling|initialism|acronym|abbreviation|letter-case form|symbol)\s+(of|for)\b|^letter\s+of\b|^a\s+letter\s+of\b/i;
const ALT_CAPS_RE = /\b[Aa]lternative\s+(?:case|letter-case|spelling)\s+(?:form\s+)?of\s+[A-Z]{2,}\b/;

interface BookHit {
  src: 'dictionaryapi' | 'wiktionary' | 'datamuse';
  pos: string;
  def: string;
}

interface BookResult {
  responded: boolean;
  hit: BookHit | null;
}

export interface OnlineVerifyResult {
  valid: boolean;
  offline: boolean;
  partOfSpeech: string;
  definition: string;
  sources: string[];
}

function stripHtml(input: unknown): string {
  return String(input ?? '')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

export function isValidDefinitionText(raw: unknown): boolean {
  const full = stripHtml(raw);
  const cleaned = full.replace(/^(?:\([^)]*\)\s*)+/, '').trim();
  if (!cleaned || cleaned.length < 3) return false;
  if (BAD_DEF_RE.test(cleaned) || BAD_DEF_RE.test(full)) return false;
  if (ALT_CAPS_RE.test(full)) return false;
  return true;
}

async function fetchJson(url: string): Promise<{ ok: boolean; status: number; data: unknown }> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), LOOKUP_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'User-Agent': 'Brainbow-Dictionary/1.2 (WordRipple)',
      },
      signal: ctl.signal,
    });
    if (res.status === 404) {
      return { ok: true, status: 404, data: null };
    }
    if (!res.ok) {
      return { ok: false, status: res.status, data: null };
    }
    const data = await res.json();
    return { ok: true, status: res.status, data };
  } catch {
    return { ok: false, status: 0, data: null };
  } finally {
    clearTimeout(timer);
  }
}

async function checkDictionaryApi(lower: string): Promise<BookResult> {
  const r = await fetchJson(
    `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(lower)}`,
  );
  if (!r.ok) return { responded: false, hit: null };
  if (!Array.isArray(r.data)) return { responded: true, hit: null };

  for (const entry of r.data) {
    if (!entry || typeof entry !== 'object') continue;
    const e = entry as { word?: unknown; meanings?: unknown };
    if (String(e.word ?? '').toLowerCase() !== lower) continue;
    const meanings = Array.isArray(e.meanings) ? e.meanings : [];
    for (const m of meanings) {
      if (!m || typeof m !== 'object') continue;
      const meaning = m as { partOfSpeech?: unknown; definitions?: unknown };
      const pos = String(meaning.partOfSpeech ?? '').toLowerCase();
      if (!ALLOWED_POS.has(pos)) continue;
      const defs = Array.isArray(meaning.definitions) ? meaning.definitions : [];
      for (const d of defs) {
        const text = (d as { definition?: unknown })?.definition;
        if (isValidDefinitionText(text)) {
          return {
            responded: true,
            hit: { src: 'dictionaryapi', pos, def: stripHtml(text).slice(0, 180) },
          };
        }
      }
    }
  }
  return { responded: true, hit: null };
}

async function checkWiktionary(lower: string): Promise<BookResult> {
  const r = await fetchJson(
    `https://en.wiktionary.org/api/rest_v1/page/definition/${encodeURIComponent(lower)}`,
  );
  if (!r.ok) return { responded: false, hit: null };
  const body = r.data as { en?: unknown } | null;
  const enList = body && Array.isArray(body.en) ? body.en : null;
  if (!enList) return { responded: true, hit: null };

  for (const sec of enList) {
    if (!sec || typeof sec !== 'object') continue;
    const section = sec as { partOfSpeech?: unknown; definitions?: unknown };
    const pos = String(section.partOfSpeech ?? '').toLowerCase();
    if (!ALLOWED_POS.has(pos)) continue;
    const defs = Array.isArray(section.definitions) ? section.definitions : [];
    for (const d of defs) {
      const text = (d as { definition?: unknown })?.definition;
      if (isValidDefinitionText(text)) {
        return {
          responded: true,
          hit: { src: 'wiktionary', pos, def: stripHtml(text).slice(0, 180) },
        };
      }
    }
  }
  return { responded: true, hit: null };
}

async function checkDatamuse(lower: string): Promise<BookResult> {
  const r = await fetchJson(
    `https://api.datamuse.com/words?sp=${encodeURIComponent(lower)}&md=dp&max=5`,
  );
  if (!r.ok) return { responded: false, hit: null };
  if (!Array.isArray(r.data)) return { responded: true, hit: null };

  const item = r.data.find(
    (x) => x && typeof x === 'object' && String((x as { word?: unknown }).word ?? '').toLowerCase() === lower,
  ) as { defs?: unknown; tags?: unknown } | undefined;

  if (!item || !Array.isArray(item.defs) || item.defs.length === 0) {
    return { responded: true, hit: null };
  }
  const tags = Array.isArray(item.tags) ? item.tags.map(String) : [];
  if (tags.includes('prop') && !tags.some((t) => t === 'n' || t === 'v' || t === 'adj' || t === 'adv')) {
    return { responded: true, hit: null };
  }
  const posMap: Record<string, string> = {
    n: 'noun',
    v: 'verb',
    adj: 'adjective',
    adv: 'adverb',
  };
  for (const rawDef of item.defs) {
    const s = String(rawDef ?? '');
    const tab = s.indexOf('\t');
    const code = tab > 0 ? s.slice(0, tab).toLowerCase() : '';
    const text = tab > 0 ? s.slice(tab + 1) : s;
    if (isValidDefinitionText(text)) {
      return {
        responded: true,
        hit: {
          src: 'datamuse',
          pos: posMap[code] ?? 'word',
          def: stripHtml(text).slice(0, 180),
        },
      };
    }
  }
  return { responded: true, hit: null };
}

export async function verifyWordOnline(word: string): Promise<OnlineVerifyResult> {
  const upper = word.trim().toUpperCase();
  if (!WORD_RE.test(upper) || SAME4_RE.test(upper)) {
    return { valid: false, offline: false, partOfSpeech: '', definition: '', sources: [] };
  }
  const lower = upper.toLowerCase();
  const results = await Promise.all([
    checkDictionaryApi(lower),
    checkWiktionary(lower),
    checkDatamuse(lower),
  ]);

  let responded = 0;
  const hits: BookHit[] = [];
  for (const r of results) {
    if (r.responded) responded += 1;
    if (r.hit) hits.push(r.hit);
  }

  if (responded === 0) {
    return { valid: false, offline: true, partOfSpeech: '', definition: '', sources: [] };
  }

  let accepted = false;
  if (hits.length >= 2) {
    accepted = true;
  } else if (hits.length === 1) {
    const h = hits[0]!;
    if (responded === 1) {
      accepted = h.src === 'dictionaryapi' || h.src === 'wiktionary';
    } else {
      accepted = (h.src === 'dictionaryapi' || h.src === 'wiktionary') && CORE_POS.has(h.pos);
    }
  }

  if (!accepted) {
    return { valid: false, offline: false, partOfSpeech: '', definition: '', sources: [] };
  }

  const best =
    hits.find((h) => h.src === 'dictionaryapi') ??
    hits.find((h) => h.src === 'wiktionary') ??
    hits[0]!;

  return {
    valid: true,
    offline: false,
    partOfSpeech: best.pos,
    definition: best.def,
    sources: hits.map((h) => h.src),
  };
}

export function createDictionaryRoutes(): Hono {
  const app = new Hono();
  const negativeCache = new Map<string, number>();
  const learnedWordCache = new Map<string, CachedLearnedWord>();
  const inFlight = new Map<string, Promise<OnlineVerifyResult>>();
  const onlineLookupSemaphore = new AsyncSemaphore(MAX_CONCURRENT_ONLINE_LOOKUPS);

  let learnedListCache: CachedLearnedList | null = null;
  let learnedListInFlight: Promise<CachedLearnedList> | null = null;
  let learnedListGeneration = 0;

  const pendingLookupIncrements = new Map<string, number>();
  let flushTimer: ReturnType<typeof setTimeout> | null = null;

  function invalidateLearnedListCache(): void {
    learnedListGeneration += 1;
    learnedListCache = null;
  }

  function pruneNegativeCache(now: number): void {
    if (negativeCache.size <= MAX_NEGATIVE_ENTRIES) return;
    for (const [k, ts] of negativeCache) {
      if (now - ts >= NEGATIVE_TTL_MS) negativeCache.delete(k);
    }
    if (negativeCache.size > MAX_NEGATIVE_ENTRIES) {
      const evictCount = Math.max(
        negativeCache.size - MAX_NEGATIVE_ENTRIES,
        Math.ceil(MAX_NEGATIVE_ENTRIES * 0.1),
      );
      let evicted = 0;
      for (const k of negativeCache.keys()) {
        if (evicted >= evictCount) break;
        negativeCache.delete(k);
        evicted += 1;
      }
    }
  }

  function cacheLearnedWord(entry: Omit<CachedLearnedWord, 'expiresAt'>): void {
    const now = Date.now();
    learnedWordCache.delete(entry.word);
    learnedWordCache.set(entry.word, { ...entry, expiresAt: now + LEARNED_WORD_TTL_MS });

    if (learnedWordCache.size <= MAX_LEARNED_WORD_ENTRIES) return;
    for (const [k, v] of learnedWordCache) {
      if (v.expiresAt <= now) learnedWordCache.delete(k);
    }
    if (learnedWordCache.size > MAX_LEARNED_WORD_ENTRIES) {
      const evictCount = Math.max(
        learnedWordCache.size - MAX_LEARNED_WORD_ENTRIES,
        Math.ceil(MAX_LEARNED_WORD_ENTRIES * 0.1),
      );
      let evicted = 0;
      for (const k of learnedWordCache.keys()) {
        if (evicted >= evictCount) break;
        if (k === entry.word) continue;
        learnedWordCache.delete(k);
        evicted += 1;
      }
    }
  }

  async function flushLookupIncrements(): Promise<void> {
    if (pendingLookupIncrements.size === 0) return;
    const batch = [...pendingLookupIncrements.entries()];
    pendingLookupIncrements.clear();
    const words = batch.map(([w]) => w);
    const counts = batch.map(([, inc]) => inc);
    try {
      await pool.query(
        `UPDATE learned_words lw
         SET lookup_count = lw.lookup_count + v.inc,
             updated_at = now()
         FROM (
           SELECT unnest($1::text[]) AS word, unnest($2::int[]) AS inc
         ) v
         WHERE lw.word = v.word`,
        [words, counts],
      );
    } catch {
      // Non-critical telemetry; ignore transient DB errors or pool shutdown
    }
  }

  function queueLookupIncrement(word: string): void {
    pendingLookupIncrements.set(word, (pendingLookupIncrements.get(word) ?? 0) + 1);
    if (pendingLookupIncrements.size >= 100) {
      if (flushTimer) {
        clearTimeout(flushTimer);
        flushTimer = null;
      }
      void flushLookupIncrements();
      return;
    }
    if (!flushTimer) {
      flushTimer = setTimeout(() => {
        flushTimer = null;
        void flushLookupIncrements();
      }, LOOKUP_FLUSH_INTERVAL_MS);
      flushTimer.unref();
    }
  }

  async function loadLearnedList(): Promise<CachedLearnedList> {
    const now = Date.now();
    if (learnedListCache && learnedListCache.expiresAt > now) {
      return learnedListCache;
    }
    if (learnedListInFlight) {
      return learnedListInFlight;
    }

    const gen = learnedListGeneration;
    const loader = (async (): Promise<CachedLearnedList> => {
      const res = await pool.query<{
        word: string;
        part_of_speech: string;
        definition: string;
      }>(
        `SELECT word, part_of_speech, definition
         FROM learned_words
         ORDER BY lookup_count DESC, updated_at DESC
         LIMIT 2000`,
      );
      const body = {
        count: res.rows.length,
        words: res.rows.map((r) => ({
          word: r.word,
          partOfSpeech: r.part_of_speech,
          definition: r.definition,
        })),
      };
      const hash = createHash('sha1')
        .update(JSON.stringify(body))
        .digest('base64url')
        .slice(0, 16);
      const snapshot: CachedLearnedList = {
        body,
        etag: `"learned-${hash}"`,
        expiresAt: Date.now() + LEARNED_LIST_TTL_MS,
      };
      if (gen === learnedListGeneration) {
        learnedListCache = snapshot;
      }
      return snapshot;
    })().finally(() => {
      if (learnedListInFlight === loader) {
        learnedListInFlight = null;
      }
    });

    learnedListInFlight = loader;
    return loader;
  }

  // Check whether a 4-letter English word is valid; consults online dictionaries & learns new words into PostgreSQL
  app.get('/v1/dictionary/check', async (c) => {
    const raw = (c.req.query('word') ?? '').trim().toUpperCase();
    if (!WORD_RE.test(raw)) {
      return c.json(
        { error: 'invalid_word', message: 'Word must be exactly 4 letters A-Z' },
        400,
      );
    }

    if (SAME4_RE.test(raw)) {
      return c.json({ word: raw, valid: false, offline: false, source: 'rejected' });
    }

    // 1. Instant built-in dictionary check (~5,470 words)
    if (BASE_FOUR_LETTER_WORDS.has(raw)) {
      c.header('Cache-Control', 'public, max-age=86400');
      return c.json({
        word: raw,
        valid: true,
        learned: false,
        offline: false,
        source: 'builtin',
        partOfSpeech: '',
        definition: '',
        sources: ['builtin'],
      });
    }

    const now = Date.now();

    // 2a. Fast in-memory learned word cache (avoids synchronous DB row locks on hot words)
    const cachedLearned = learnedWordCache.get(raw);
    if (cachedLearned && cachedLearned.expiresAt > now) {
      // Refresh LRU position
      learnedWordCache.delete(raw);
      learnedWordCache.set(raw, cachedLearned);
      queueLookupIncrement(raw);
      c.header('Cache-Control', 'public, max-age=3600');
      return c.json({
        word: cachedLearned.word,
        valid: true,
        learned: false,
        offline: false,
        source: 'learned',
        partOfSpeech: cachedLearned.partOfSpeech,
        definition: cachedLearned.definition,
        sources: cachedLearned.sources,
      });
    }

    // 2b. Read-only lookup in PostgreSQL community-learned words table (debounced lookup_count increment)
    try {
      const existing = await pool.query<{
        word: string;
        part_of_speech: string;
        definition: string;
        sources: string[];
      }>(
        `SELECT word, part_of_speech, definition, sources
         FROM learned_words
         WHERE word = $1`,
        [raw],
      );
      const row = existing.rows[0];
      if (row) {
        cacheLearnedWord({
          word: row.word,
          partOfSpeech: row.part_of_speech,
          definition: row.definition,
          sources: row.sources,
        });
        queueLookupIncrement(row.word);
        c.header('Cache-Control', 'public, max-age=3600');
        return c.json({
          word: row.word,
          valid: true,
          learned: false,
          offline: false,
          source: 'learned',
          partOfSpeech: row.part_of_speech,
          definition: row.definition,
          sources: row.sources,
        });
      }
    } catch (err) {
      // If migration hasn't run yet or transient DB hiccup, keep going so lookup still works
      console.warn('[dictionary] learned_words lookup skipped:', err);
    }

    // 3. Fast in-memory negative cache
    const negTs = negativeCache.get(raw);
    if (negTs && now - negTs < NEGATIVE_TTL_MS) {
      return c.json({ word: raw, valid: false, offline: false, source: 'cached' });
    }

    // 4. Live multi-book online dictionary verification (singleflight per word + concurrency semaphore)
    let pending = inFlight.get(raw);
    if (!pending) {
      pending = onlineLookupSemaphore.run(() => verifyWordOnline(raw)).finally(() => {
        if (inFlight.get(raw) === pending) {
          inFlight.delete(raw);
        }
      });
      inFlight.set(raw, pending);
    }
    const result = await pending;

    if (result.valid) {
      negativeCache.delete(raw);
      const pos = result.partOfSpeech.slice(0, 32) || 'word';
      const def = result.definition.slice(0, 240);
      try {
        await pool.query(
          `INSERT INTO learned_words (word, part_of_speech, definition, sources, lookup_count)
           VALUES ($1, $2, $3, $4, 1)
           ON CONFLICT (word) DO UPDATE SET
             lookup_count = learned_words.lookup_count + 1,
             part_of_speech = CASE WHEN learned_words.part_of_speech = '' THEN EXCLUDED.part_of_speech ELSE learned_words.part_of_speech END,
             definition = CASE WHEN learned_words.definition = '' THEN EXCLUDED.definition ELSE learned_words.definition END,
             sources = CASE WHEN array_length(learned_words.sources, 1) IS NULL THEN EXCLUDED.sources ELSE learned_words.sources END,
             updated_at = now()`,
          [raw, pos, def, result.sources],
        );
        cacheLearnedWord({
          word: raw,
          partOfSpeech: pos,
          definition: def,
          sources: result.sources,
        });
        invalidateLearnedListCache();
      } catch (err) {
        console.warn('[dictionary] Failed to persist learned word:', err);
      }

      return c.json({
        word: raw,
        valid: true,
        learned: true,
        offline: false,
        source: 'online',
        partOfSpeech: result.partOfSpeech,
        definition: result.definition,
        sources: result.sources,
      });
    }

    if (!result.offline) {
      pruneNegativeCache(now);
      negativeCache.delete(raw);
      negativeCache.set(raw, now);
    }

    return c.json({
      word: raw,
      valid: false,
      offline: result.offline,
      source: result.offline ? 'offline' : 'online',
    });
  });

  // Public list of community-learned 4-letter words (60s singleflight cache + ETag/304)
  app.get('/v1/dictionary/learned', async (c) => {
    try {
      const cached = await loadLearnedList();
      c.header('ETag', cached.etag);
      c.header('Cache-Control', 'public, max-age=60, stale-while-revalidate=120');
      if (etagMatches(c.req.header('If-None-Match'), cached.etag)) {
        return c.body(null, 304);
      }
      return c.json(cached.body);
    } catch (err) {
      console.warn('[dictionary] learned_words list failed:', err);
      return c.json({ count: 0, words: [] });
    }
  });

  return app;
}

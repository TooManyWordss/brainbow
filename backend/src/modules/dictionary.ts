import { createHash } from 'node:crypto';
import { Hono, type Context } from 'hono';
import { pool } from '../db/pool.js';
import { GAMES } from '../shared/catalog.js';
import { isBlocked, lexicon } from '../shared/lexicon.js';
import { requireAdminKey } from './admin.js';
import { lookupPair, lookupWord, type PairVerdict, type Verdict } from './word-lookup.js';

/* The one judge of "is this a word?" for every word game. Order: slurs, the shipped lists, what players' lookups have
   taught us, a 24 h memory of refusals, then the online lookup. Everything still answers from the shipped lists when the
   database is away or migration 008 has not run. */

const WORD_RE = /^[A-Z]{3,15}$/;
const PART_RE = /^[A-Z]{2,12}$/;
const SAME_RE = /^(.)\1+$/;
const DAY_MS = 24 * 60 * 60 * 1000;
const CACHE_MAX = 5_000;
const LEARNED_TTL_MS = 5 * 60 * 1000;
const LIST_TTL_MS = 60_000;
const LIST_MAX = 3_000;
const FLUSH_MS = 10_000;
const DB_MS = 1_500; // a player never waits longer than this for the database
const LIST_DB_MS = 4_000; // apps fetch the learned list in the background and give up after 6 s
/* The list for `since` starts this many revs earlier: a rev is taken just before its row is saved, so a slightly older
   one can appear after an app has already synced past it. Apps ignore what they already have. */
const REV_OVERLAP = 50;
const GAME_IDS = new Set<string>(GAMES.map((g) => g.id));

type Kind = 'word' | 'compound';

/* a small map that forgets: old entries expire, and the oldest go first when it is full */
class ShortMemory<V> {
  private readonly m = new Map<string, { v: V; until: number }>();
  constructor(private readonly ttl: number) {}
  get(k: string): V | undefined {
    const e = this.m.get(k);
    if (!e) return undefined;
    if (e.until > Date.now()) return e.v;
    this.m.delete(k);
    return undefined;
  }
  set(k: string, v: V): void {
    this.m.delete(k);
    this.m.set(k, { v, until: Date.now() + this.ttl });
    if (this.m.size > CACHE_MAX) this.m.delete(this.m.keys().next().value!);
  }
  delete(k: string): void { this.m.delete(k); }
}

const within = <T>(ms: number, work: Promise<T>, otherwise: T): Promise<T> =>
  Promise.race([work, new Promise<T>((r) => { setTimeout(() => r(otherwise), ms).unref(); })]);

const isSlur = (a: string, b = ''): boolean => isBlocked(a) || (!!b && (isBlocked(b) || isBlocked(a + b)));

interface Known { status: 'active' | 'candidate' | 'blocked'; pos: string; def: string; sources: string[] }

interface Delta {
  rev: number;
  words: Array<{ word: string; partOfSpeech: string; definition: string }>;
  compounds: Array<[string, string]>;
  removedWords: string[];
  removedCompounds: Array<[string, string]>;
}

function etagMatches(ifNoneMatch: string | undefined, etag: string): boolean {
  if (!ifNoneMatch) return false;
  return ifNoneMatch.split(',').some((p) => p.trim() === '*' || p.trim().replace(/^W\//i, '') === etag);
}

export function createDictionaryRoutes(): Hono {
  const app = new Hono();
  const known = new ShortMemory<Known>(LEARNED_TTL_MS);
  const refused = new ShortMemory<true>(DAY_MS);
  const lists = new Map<string, { at: number; body: unknown; etag: string }>();
  const inFlight = new Map<string, Promise<Verdict | PairVerdict>>();

  /* ---------- counts, written in batches so a popular word never locks its row ---------- */
  const lookups = new Map<string, number>();
  const misses = new Map<string, { kind: Kind; entry: string; game: string; verdict: string; score: number; n: number }>();
  let timer: ReturnType<typeof setTimeout> | null = null;
  let flushedAt = 0;

  async function flush(): Promise<void> {
    if (timer) clearTimeout(timer);
    timer = null;
    flushedAt = Date.now();
    const seen = [...lookups];
    const missed = [...misses.values()];
    lookups.clear();
    misses.clear();
    try {
      if (seen.length) {
        await pool.query(
          `UPDATE learned_words w SET lookup_count = w.lookup_count + v.n, updated_at = now()
           FROM (SELECT unnest($1::text[]) AS word, unnest($2::int[]) AS n) v WHERE w.word = v.word`,
          [seen.map((x) => x[0]), seen.map((x) => x[1])],
        );
      }
      if (missed.length) {
        await pool.query(
          `INSERT INTO lexicon_misses (kind, entry, game_id, verdict, score, count)
           SELECT * FROM unnest($1::text[], $2::text[], $3::text[], $4::text[], $5::smallint[], $6::int[])
           ON CONFLICT (kind, entry, game_id) DO UPDATE SET
             count = lexicon_misses.count + EXCLUDED.count, verdict = EXCLUDED.verdict,
             score = EXCLUDED.score, last_seen = now()`,
          [missed.map((m) => m.kind), missed.map((m) => m.entry), missed.map((m) => m.game),
            missed.map((m) => m.verdict), missed.map((m) => m.score), missed.map((m) => m.n)],
        );
      }
    } catch {
      /* counts only: never worth failing a lookup for */
    }
  }
  /* A serverless instance can be frozen for good once it has answered, and a timer would lose its counts. So the first
     count in ten seconds is written before answering, and the timer is only for the ones that follow closely. */
  async function flushSoon(): Promise<void> {
    if (Date.now() - flushedAt >= FLUSH_MS) await within(DB_MS, flush(), undefined);
    else if (!timer) { timer = setTimeout(() => void flush(), FLUSH_MS); timer.unref(); }
  }
  async function countMiss(kind: Kind, entry: string, game: string, v: Verdict): Promise<void> {
    const key = `${kind}|${entry}|${game}`;
    const m = misses.get(key);
    if (m) m.n += 1;
    else if (misses.size < 500) misses.set(key, { kind, entry, game, verdict: v.status, score: v.score, n: 1 });
    await flushSoon();
  }

  /* ---------- what the database has learned ---------- */
  async function findKnown(kind: Kind, key: string): Promise<Known | null> {
    const hit = known.get(`${kind}|${key}`);
    if (hit) return hit;
    try {
      const res = kind === 'word'
        ? await pool.query(`SELECT status, part_of_speech AS pos, definition AS def, sources FROM learned_words WHERE word = $1`, [key])
        : await pool.query(`SELECT status, '' AS pos, '' AS def, sources FROM learned_compounds WHERE a = $1 AND b = $2`, key.split(' '));
      const row = res.rows[0] as Known | undefined;
      if (row) known.set(`${kind}|${key}`, row);
      return row ?? null;
    } catch (err) {
      console.warn('[dictionary] learned lookup skipped:', (err as Error).message);
      return null;
    }
  }

  async function remember(kind: Kind, key: string, v: Verdict | PairVerdict): Promise<void> {
    /* While Wiktionary is away a regular ending is enough for this play, and lets EATED through: do not keep that. */
    if (!v.sources.includes('wiktionary')) return;
    const status = v.learn ? 'active' : 'candidate';
    known.set(`${kind}|${key}`, { status, pos: v.partOfSpeech, def: '', sources: v.sources });
    try {
      if (kind === 'word') {
        await pool.query(
          `INSERT INTO learned_words (word, part_of_speech, sources, confidence, status)
           VALUES ($1, $2, $3, $4, $5) ON CONFLICT (word) DO NOTHING`,
          [key, v.partOfSpeech || 'word', v.sources, v.score, status],
        );
      } else {
        await pool.query(
          `INSERT INTO learned_compounds (a, b, form, sources, confidence, status)
           VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT (a, b) DO NOTHING`,
          [...key.split(' '), (v as PairVerdict).form, v.sources, v.score, status],
        );
      }
      lists.clear();
    } catch (err) {
      console.warn('[dictionary] could not save a learned entry:', (err as Error).message);
    }
  }

  /* ---------- GET /v1/dictionary/check?word=KIT  or  ?a=SNOW&b=DAY ---------- */
  const answer = (c: Context, status: string, source: string, more: Record<string, unknown> = {}) =>
    c.json({
      ...more, status, valid: status === 'valid', source,
      offline: status === 'unknown', // apps from before `status` read this one
      learned: more.learned ?? false,
      partOfSpeech: more.partOfSpeech ?? '', definition: more.definition ?? '', sources: more.sources ?? [],
    });

  app.get('/v1/dictionary/check', async (c) => {
    const read = (k: string) => (c.req.query(k) ?? '').trim().toUpperCase();
    const gameQ = (c.req.query('game') ?? '').trim();
    const game = GAME_IDS.has(gameQ) ? gameQ : 'other';
    const a = read('a');
    const b = read('b');
    const pair = !!(a || b);
    const word = read('word');
    if (pair ? !PART_RE.test(a) || !PART_RE.test(b) : !WORD_RE.test(word)) {
      return c.json({ error: 'invalid_word', message: 'Send ?word= with 3-15 letters A-Z, or ?a= and ?b= with 2-12 each' }, 400);
    }
    const kind: Kind = pair ? 'compound' : 'word';
    const key = pair ? `${a} ${b}` : word;
    const id = pair ? { a, b } : { word };

    if (pair ? isSlur(a, b) : isSlur(word) || SAME_RE.test(word)) {
      return answer(c, 'invalid', 'rejected', id);
    }

    const row = await within(DB_MS, findKnown(kind, key), null);
    if (row?.status === 'blocked') return answer(c, 'invalid', 'blocked', id);

    if (pair ? lexicon().hasCompound(a, b) : lexicon().has(word)) {
      c.header('Cache-Control', 'public, max-age=3600');
      return answer(c, 'valid', 'builtin', { ...id, sources: ['builtin'] });
    }
    if (pair && lexicon().isAccident(a, b)) return answer(c, 'accident', 'builtin', id);

    if (row) {
      if (!pair) { lookups.set(word, (lookups.get(word) ?? 0) + 1); await flushSoon(); }
      c.header('Cache-Control', 'public, max-age=3600');
      return answer(c, 'valid', 'learned', { ...id, partOfSpeech: row.pos, definition: row.def, sources: row.sources });
    }
    if (refused.get(`${kind}|${key}`)) return answer(c, 'invalid', 'cached', id);

    /* one lookup and one save per entry, however many players ask at once */
    const flightKey = `${kind}|${key}`;
    let flight = inFlight.get(flightKey);
    if (!flight) {
      const asked: Promise<Verdict | PairVerdict> = pair ? lookupPair(a, b) : lookupWord(word);
      flight = asked.then(async (v) => {
        if (v.status === 'valid') await within(DB_MS, remember(kind, key, v), undefined);
        return v;
      }).finally(() => inFlight.delete(flightKey));
      inFlight.set(flightKey, flight);
    }
    const v = await flight;
    if (v.status === 'valid') {
      /* learned: false means "yes, this once": the app must not keep a word nobody has confirmed */
      return answer(c, 'valid', 'online', { ...id, learned: v.sources.includes('wiktionary'), partOfSpeech: v.partOfSpeech, sources: v.sources });
    }
    if (v.status === 'invalid') refused.set(flightKey, true);
    await countMiss(kind, key, game, v);
    return answer(c, v.status, v.status === 'unknown' ? 'offline' : 'online', id);
  });

  /* ---------- GET /v1/dictionary/learned ---------- */
  async function deltaSince(since: number): Promise<Delta> {
    const res = await pool.query<{ rev: string; a: string; b: string | null; status: string; pos: string; def: string }>(
      `SELECT rev, a, b, status, pos, def FROM (
         SELECT rev, word AS a, NULL AS b, status, part_of_speech AS pos, definition AS def FROM learned_words WHERE rev > $1
         UNION ALL
         SELECT rev, a, b, status, '', '' FROM learned_compounds WHERE rev > $1
       ) x WHERE status <> 'candidate' ORDER BY rev LIMIT ${LIST_MAX}`,
      [Math.max(0, since - REV_OVERLAP)],
    );
    const out: Delta = { rev: since, words: [], compounds: [], removedWords: [], removedCompounds: [] };
    for (const r of res.rows) {
      out.rev = Math.max(out.rev, Number(r.rev));
      /* the old table can hold slurs from before they were refused: tell apps to drop them */
      if (r.status === 'blocked' || isSlur(r.a, r.b ?? '')) r.b ? out.removedCompounds.push([r.a, r.b]) : out.removedWords.push(r.a);
      else if (r.b) out.compounds.push([r.a, r.b]);
      else out.words.push({ word: r.a, partOfSpeech: r.pos, definition: r.def });
    }
    return out;
  }

  /* installed apps from before the lists covered every length: four letters, this exact shape */
  async function fourLetterList(): Promise<unknown> {
    const res = await pool.query<{ word: string }>(
      `SELECT word, part_of_speech AS "partOfSpeech", definition FROM learned_words
       WHERE status = 'active' AND char_length(word) = 4 ORDER BY lookup_count DESC, updated_at DESC LIMIT 2000`,
    );
    const words = res.rows.filter((r) => !isSlur(r.word));
    return { count: words.length, words };
  }

  app.get('/v1/dictionary/learned', async (c) => {
    const q = c.req.query('since');
    const since = q === undefined ? -1 : Math.min(Number.MAX_SAFE_INTEGER, Math.max(0, Math.floor(Number(q)) || 0));
    const key = String(since);
    try {
      let hit = lists.get(key);
      if (!hit || Date.now() - hit.at > LIST_TTL_MS) {
        const body = await within<unknown>(LIST_DB_MS, since < 0 ? fourLetterList() : deltaSince(since), null);
        if (!body) throw new Error('the database took too long');
        const etag = `"learned-${createHash('sha1').update(JSON.stringify(body)).digest('base64url').slice(0, 16)}"`;
        hit = { at: Date.now(), body, etag };
        if (lists.size > 200) lists.clear();
        lists.set(key, hit);
      }
      c.header('ETag', hit.etag);
      c.header('Cache-Control', 'public, max-age=60, stale-while-revalidate=120');
      if (etagMatches(c.req.header('If-None-Match'), hit.etag)) return c.body(null, 304);
      return c.json(hit.body as object);
    } catch (err) {
      console.warn('[dictionary] learned list failed:', (err as Error).message);
      return c.json(since < 0 ? { count: 0, words: [] }
        : { rev: since, words: [], compounds: [], removedWords: [], removedCompounds: [] });
    }
  });

  /* ---------- admin: allow or block a word or a pair for everyone. Works on shipped words too. ---------- */
  app.post('/v1/admin/dictionary', requireAdminKey, async (c) => {
    const raw = await c.req.json().catch(() => ({}));
    const up = (v: unknown) => String(v ?? '').trim().toUpperCase();
    const status = raw?.status === 'active' || raw?.status === 'blocked' ? (raw.status as string) : '';
    const word = up(raw?.word);
    const a = up(raw?.a);
    const b = up(raw?.b);
    const isWord = WORD_RE.test(word);
    if (!status || (!isWord && !(PART_RE.test(a) && PART_RE.test(b)))) {
      return c.json({ error: 'invalid_request', message: 'Send {word} or {a, b}, and status "active" or "blocked"' }, 400);
    }
    /* rev moves only when something changes, so apps are told about it once */
    if (isWord) {
      await pool.query(
        `INSERT INTO learned_words (word, sources, status) VALUES ($1, '{admin}', $2)
         ON CONFLICT (word) DO UPDATE SET status = EXCLUDED.status, rev = nextval('lexicon_rev'), updated_at = now()
         WHERE learned_words.status <> EXCLUDED.status`, [word, status]);
    } else {
      await pool.query(
        `INSERT INTO learned_compounds (a, b, form, sources, status) VALUES ($1, $2, 'open', '{admin}', $3)
         ON CONFLICT (a, b) DO UPDATE SET status = EXCLUDED.status, rev = nextval('lexicon_rev')
         WHERE learned_compounds.status <> EXCLUDED.status`, [a, b, status]);
    }
    const k = isWord ? `word|${word}` : `compound|${a} ${b}`;
    known.delete(k);
    refused.delete(k);
    lists.clear();
    return c.json({ ok: true, status, ...(isWord ? { word } : { a, b }) });
  });

  /* what players tried that we could not confirm: the to-do list for the next training run (npm run dict:review) */
  app.get('/v1/admin/dictionary/review', requireAdminKey, async (c) => {
    const [missed, candidates] = await Promise.all([
      pool.query(`SELECT kind, entry, verdict, max(score) AS score, sum(count)::int AS count, array_agg(DISTINCT game_id) AS games
                  FROM lexicon_misses GROUP BY kind, entry, verdict ORDER BY 5 DESC LIMIT 500`),
      pool.query(`SELECT word AS entry, status, sources, lookup_count AS count FROM learned_words WHERE 'admin' <> ALL(sources)
                  UNION ALL SELECT a || ' ' || b, status, sources, lookup_count FROM learned_compounds WHERE 'admin' <> ALL(sources)
                  ORDER BY 4 DESC LIMIT 1000`),
    ]);
    return c.json({ missed: missed.rows, learned: candidates.rows });
  });

  return app;
}

/* nightly: one-off misses are forgotten after 30 days, and the table never grows past 50,000 rows */
export async function pruneLexiconMisses(): Promise<void> {
  await pool.query(`DELETE FROM lexicon_misses WHERE count = 1 AND last_seen < now() - interval '30 days'`);
  await pool.query(
    `DELETE FROM lexicon_misses WHERE ctid IN (
       SELECT ctid FROM lexicon_misses ORDER BY count DESC, last_seen DESC OFFSET 50000)`);
}

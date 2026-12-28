import 'dotenv/config';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test, { after, beforeEach, mock } from 'node:test';
import { app } from '../src/app.js';
import { closePool, pool } from '../src/db/pool.js';
import { createDictionaryRoutes } from '../src/modules/dictionary.js';
import { resetLookupPause, scorePair, scoreWord } from '../src/modules/word-lookup.js';
import { isBlocked, isRegularForm, lexicon } from '../src/shared/lexicon.js';

/* No test here goes online: `wiki` plays Wiktionary, word -> its English categories. */
let wiki: Record<string, string[]> = {};
let wikiDown = false;
let standIn = 500; // what the Free Dictionary API answers with
let asked = 0;
const realFetch = globalThis.fetch;
globalThis.fetch = (async (input: string | URL | Request) => {
  const url = new URL(String(input instanceof Request ? input.url : input));
  asked += 1;
  if (url.hostname !== 'en.wiktionary.org') return new Response('[]', { status: standIn });
  if (wikiDown) return new Response('busy', { status: 500 });
  const pages = (url.searchParams.get('titles') ?? '').split('|').map((title) =>
    wiki[title] ? { title, categories: wiki[title]!.map((c) => ({ title: `Category:English ${c}` })) } : { title, missing: true });
  return new Response(JSON.stringify({ query: { pages } }), { status: 200, headers: { 'content-type': 'application/json' } });
}) as typeof fetch;

const WORDS = ['ZORPLE', 'ZORPLED', 'ZEEPLE', 'QXZJ', 'ZIMBO', 'ZAMBLE', 'ZOWDER', 'EATED', 'ZUPPLE', 'SPIC'];
const cleanUp = async () => {
  await pool.query(`DELETE FROM learned_words WHERE word = ANY($1)`, [WORDS]);
  await pool.query(`DELETE FROM learned_compounds WHERE a = 'ZORPLE' OR b = 'ZORPLE'`);
  await pool.query(`DELETE FROM lexicon_misses WHERE entry = ANY($1)`, [WORDS]);
};
beforeEach(() => { wiki = {}; wikiDown = false; standIn = 500; asked = 0; resetLookupPause(); });
after(async () => {
  globalThis.fetch = realFetch;
  await cleanUp().catch(() => {});
  await closePool();
});

async function get<T = any>(path: string, init: RequestInit = {}): Promise<{ status: number; body: T }> {
  const res = await app.request(path, init);
  return { status: res.status, body: (await res.json()) as T };
}
const check = (q: string) => get(`/v1/dictionary/check?${q}`);

test('the shipped lists', () => {
  const has = (w: string) => lexicon().has(w);
  for (const w of ['KIT', 'PUB', 'ERA', 'NOR', 'EMAIL', 'REHAB', 'TUMOR', 'DILL', 'ADZE', 'GHEE', 'SNOWMAN']) assert.ok(has(w), w);
  for (const w of ['QXZJ', 'ZZZ', 'RECIEVE', 'TEH']) assert.ok(!has(w), w);
  assert.ok(isBlocked('SPIC') && !has('SPIC'));
  assert.ok(lexicon().hasCompound('FIRE', 'ALARM') && !lexicon().hasCompound('CAR', 'PET'));
  assert.ok(lexicon().isAccident('CAR', 'PET'));
  assert.ok(isRegularForm('BAKES') && isRegularForm('BERRIES') && !isRegularForm('XQZS'));
});

test('weighing the evidence', () => {
  const none = { freeDictionary: null, likely: false, regularForm: false } as const;
  const w = (...c: string[]) => scoreWord({ ...none, wiki: new Set(c) });
  assert.equal(w('lemmas', 'nouns').status, 'valid');
  assert.equal(w('lemmas', 'nouns').learn, true);
  assert.equal(w('nouns', 'misspellings').status, 'invalid');
  assert.equal(w('proper nouns').status, 'invalid');
  assert.equal(w('interjections', 'initialisms').status, 'invalid');
  assert.equal(w('nouns', 'ethnic slurs').status, 'invalid');
  assert.equal(scoreWord({ ...none, wiki: null }).status, 'invalid');
  assert.equal(scoreWord({ ...none, wiki: undefined }).status, 'unknown', 'nobody answered');
  assert.equal(scoreWord({ ...none, wiki: undefined, regularForm: true }).status, 'valid');

  assert.equal(scorePair('SNOW', 'DAY', null).status, 'unknown');
  assert.equal(scorePair('SNOW', 'DAY', new Map([['snow day', new Set(['nouns', 'multiword terms'])]])).form, 'open');
  assert.equal(scorePair('CAR', 'PET', new Map([['carpet', new Set(['nouns'])]])).status, 'invalid', 'one word, not a pair');
  assert.equal(scorePair('BED', 'ROOM', new Map([['bedroom', new Set(['nouns', 'compound terms'])]])).form, 'closed');
});

test('GET /v1/dictionary/check', async (t) => {
  await cleanUp();
  await t.test('refuses malformed input', async () => {
    for (const q of ['word=AB', 'word=ABC1', 'word=', 'a=SNOW', 'a=S&b=DAY', `word=${'A'.repeat(16)}`]) assert.equal((await check(q)).status, 400, q);
  });
  await t.test('answers known words, slurs and accidents without going online', async () => {
    assert.deepEqual([(await check('word=kit')).body.status, (await check('word=KIT')).body.source], ['valid', 'builtin']);
    assert.equal((await check('word=SPIC')).body.status, 'invalid');
    assert.equal((await check('word=ZZZZ')).body.status, 'invalid');
    assert.equal((await check('a=FIRE&b=ALARM')).body.status, 'valid');
    assert.equal((await check('a=CAR&b=PET')).body.status, 'accident');
    assert.equal(asked, 0);
  });
  await t.test('learns a real word once and shares it', async () => {
    wiki.zorple = ['lemmas', 'nouns'];
    const first = (await check('word=ZORPLE&game=loop')).body;
    assert.deepEqual([first.valid, first.learned, first.source], [true, true, 'online']);
    const online = asked;
    const again = (await check('word=ZORPLE')).body;
    assert.deepEqual([again.valid, again.source, asked], [true, 'learned', online]);
    const delta = (await get('/v1/dictionary/learned?since=0')).body;
    assert.ok(delta.words.some((x: { word: string }) => x.word === 'ZORPLE') && delta.rev > 0);
    const nothing = (await get(`/v1/dictionary/learned?since=${delta.rev}`)).body;
    assert.equal(nothing.rev, delta.rev);
  });
  await t.test('refuses what Wiktionary does not know, and asks only once', async () => {
    assert.equal((await check('word=QXZJ')).body.status, 'invalid');
    const online = asked;
    assert.equal((await check('word=QXZJ')).body.status, 'invalid');
    assert.equal(asked, online);
  });
  await t.test('says unknown, not wrong, when nobody can answer', async () => {
    wikiDown = true;
    const r = (await check('word=ZIMBO')).body;
    assert.deepEqual([r.status, r.valid, r.offline], ['unknown', false, true]);
    wikiDown = false; wiki.zimbo = ['nouns'];
    assert.equal((await check('word=ZIMBO')).body.status, 'valid', 'an outage is not remembered');
  });
  await t.test('the stand-in not knowing a word is not a no, and its being busy does not silence Wiktionary', async () => {
    wikiDown = true; standIn = 404;
    assert.equal((await check('word=ZOWDER')).body.status, 'unknown');
    standIn = 429;
    assert.equal((await check('word=ZOWDER')).body.status, 'unknown');
    wikiDown = false; wiki.zowder = ['nouns'];
    assert.equal((await check('word=ZOWDER')).body.status, 'valid');
  });
  await t.test('a word let through during an outage is never saved', async () => {
    wikiDown = true;
    assert.equal((await check('word=EATED')).body.status, 'valid', 'the player gets the benefit of the doubt');
    assert.equal((await pool.query(`SELECT 1 FROM learned_words WHERE word = 'EATED'`)).rowCount, 0);
    wikiDown = false;
    assert.equal((await check('word=EATED')).body.status, 'invalid', 'nor remembered once Wiktionary is back');
  });
  await t.test('many players asking at once cost one lookup and one save', async () => {
    wiki.zupple = ['nouns'];
    const saves = mock.method(pool, 'query');
    const all = await Promise.all(Array.from({ length: 12 }, () => check('word=ZUPPLE')));
    const inserts = saves.mock.calls.filter((c) => /INSERT INTO learned_words/.test(String(c.arguments[0]))).length;
    saves.mock.restore();
    assert.ok(all.every((r) => r.body.valid));
    assert.deepEqual([asked, inserts], [1, 1]);
  });
  await t.test('a word saved out of order still reaches apps that have synced past it', async () => {
    const { rev } = (await get('/v1/dictionary/learned?since=0')).body;
    await pool.query(`UPDATE learned_words SET rev = $1 WHERE word = 'ZORPLE'`, [rev - 1]);
    const late = (await get(`/v1/dictionary/learned?since=${rev}&late`)).body;
    assert.ok(late.words.some((x: { word: string }) => x.word === 'ZORPLE'));
    assert.equal(late.rev, rev, 'rev never goes back');
  });
  await t.test('a miss is written before answering, because a serverless timer may never fire', async () => {
    const res = await createDictionaryRoutes().request('/v1/dictionary/check?word=QXZJ&game=loop');
    assert.equal(((await res.json()) as any).status, 'invalid');
    const { rows } = await pool.query(`SELECT verdict, count FROM lexicon_misses WHERE entry = 'QXZJ' AND game_id = 'loop'`);
    assert.deepEqual(rows, [{ verdict: 'invalid', count: 1 }]);
  });
  await t.test('learns pairs', async () => {
    wiki['zorple day'] = ['nouns', 'multiword terms'];
    assert.equal((await check('a=ZORPLE&b=DAY&game=chain')).body.status, 'valid');
    const delta = (await get('/v1/dictionary/learned?since=0')).body;
    assert.ok(delta.compounds.some((p: string[]) => p.join(' ') === 'ZORPLE DAY'));
  });
  await t.test('older apps still get their four-letter list', async () => {
    const r = (await get('/v1/dictionary/learned')).body;
    assert.ok(Array.isArray(r.words) && r.words.every((x: { word: string }) => x.word.length === 4));
  });
});

test('admins can block and allow a word for everyone', async () => {
  const key = (process.env.ADMIN_API_KEY ||= 'dictionary-test-admin-key-000000');
  const send = (body: object, k = key) => get('/v1/admin/dictionary', {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-admin-key': k }, body: JSON.stringify(body),
  });
  assert.notEqual((await send({ word: 'ZAMBLE', status: 'active' }, 'wrong')).status, 200);
  assert.equal((await send({ word: 'ZAMBLE', status: 'active' })).status, 200);
  assert.equal((await check('word=ZAMBLE')).body.status, 'valid');
  assert.equal((await send({ word: 'ZAMBLE', status: 'blocked' })).status, 200);
  assert.equal((await check('word=ZAMBLE')).body.status, 'invalid');
  const delta = (await get('/v1/dictionary/learned?since=0')).body;
  assert.ok(delta.removedWords.includes('ZAMBLE'));

  /* the live table was filled before slurs were refused */
  await pool.query(`INSERT INTO learned_words (word) VALUES ('SPIC') ON CONFLICT DO NOTHING`);
  await send({ word: 'ZAMBLE', status: 'active' }); // also empties the list cache
  const lists = [(await get('/v1/dictionary/learned')).body, (await get('/v1/dictionary/learned?since=0')).body];
  for (const l of lists) assert.ok(!l.words.some((x: { word: string }) => x.word === 'SPIC'));
  assert.ok(lists[1].removedWords.includes('SPIC'));
  assert.equal((await send({ word: 'ZAMBLE', status: 'maybe' })).status, 400);
});

test('without the database (down, slow, or migration 008 not run yet) words are still judged', async () => {
  const routes = createDictionaryRoutes();
  const ask = async (path: string) => {
    const res = await routes.request(path);
    assert.equal(res.status, 200, path);
    return (await res.json()) as any;
  };
  const db = mock.method(pool, 'query', async () => { throw new Error('column "status" does not exist'); });
  try {
    wiki.zorple = ['nouns'];
    assert.equal((await ask('/v1/dictionary/check?word=KIT')).status, 'valid');
    assert.equal((await ask('/v1/dictionary/check?word=ZORPLE')).status, 'valid');
    assert.equal((await ask('/v1/dictionary/check?word=QXZJ')).status, 'invalid');
    assert.deepEqual(await ask('/v1/dictionary/learned'), { count: 0, words: [] });
    assert.equal((await ask('/v1/dictionary/learned?since=7')).rev, 7);
    db.mock.mockImplementation((() => new Promise(() => {})) as any);
    const t0 = Date.now();
    assert.equal((await ask('/v1/dictionary/check?word=PUB')).status, 'valid');
    assert.ok(Date.now() - t0 < 3000, 'a hanging database does not hold the player up');
    const t1 = Date.now();
    assert.equal((await ask('/v1/dictionary/learned?since=9')).rev, 9);
    assert.ok(Date.now() - t1 < 5500, 'nor the learned list');
  } finally {
    db.mock.restore();
  }
});

test('migration 008 on a table that already has words, run twice', async () => {
  const sql = (f: string) => readFileSync(new URL(`../db/migrations/${f}`, import.meta.url), 'utf8');
  const db = await pool.connect();
  const refuses = async (q: string) => {
    await db.query('SAVEPOINT s');
    await assert.rejects(db.query(q), /check constraint/, q);
    await db.query('ROLLBACK TO SAVEPOINT s');
  };
  try {
    /* a schema of its own, rolled back at the end: the real tables are never touched */
    await db.query('BEGIN');
    await db.query('CREATE SCHEMA lexicon_migration_test');
    await db.query('SET LOCAL search_path TO lexicon_migration_test');
    await db.query(sql('004_learned_dictionary.sql'));
    await db.query(`INSERT INTO learned_words (word, part_of_speech, definition, sources, lookup_count)
                    VALUES ('YEET', 'verb', 'to throw', '{wiktionary}', 7), ('ZORB', 'noun', '', '{}', 1)`);
    await refuses(`INSERT INTO learned_words (word) VALUES ('ZORPLE')`);

    const all = async () => (await db.query(
      `SELECT word, definition, lookup_count, status, confidence, rev::int AS rev FROM learned_words ORDER BY word`)).rows;
    await db.query(sql('008_lexicon.sql'));
    const first = await all();
    assert.deepEqual(first.map((r) => [r.word, r.definition, r.lookup_count, r.status, r.confidence]),
      [['YEET', 'to throw', 7, 'active', 3], ['ZORB', '', 1, 'active', 3]]);
    assert.deepEqual(first.map((r) => r.rev).sort(), [1, 2], 'every old word gets a rev of its own, so apps fetch it');

    await db.query(sql('008_lexicon.sql'));
    assert.deepEqual(await all(), first, 'a second run changes nothing');

    await db.query(`INSERT INTO learned_words (word) VALUES ('ZORPLE'), ('KIX')`);
    await db.query(`INSERT INTO learned_compounds (a, b, form) VALUES ('SNOW', 'DAY', 'open')`);
    const revs = (await db.query(`SELECT rev::int AS rev FROM learned_words UNION ALL SELECT rev::int FROM learned_compounds ORDER BY 1`)).rows;
    assert.deepEqual(revs.map((r) => r.rev), [1, 2, 3, 4, 5], 'words and pairs share one count');
    await refuses(`INSERT INTO learned_words (word) VALUES ('AB')`);
    await refuses(`INSERT INTO learned_words (word, status) VALUES ('ZEEPLE', 'maybe')`);
  } finally {
    await db.query('ROLLBACK');
    db.release();
  }
});

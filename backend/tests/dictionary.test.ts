import 'dotenv/config';
import assert from 'node:assert/strict';
import test, { after } from 'node:test';
import { app } from '../src/app.js';
import { closePool, pool } from '../src/db/pool.js';
import { isValidDefinitionText } from '../src/modules/dictionary.js';
import { BASE_FOUR_LETTER_WORDS } from '../src/shared/dictionary-words.js';

const testLearnedWords = ['BOOP'];

after(async () => {
  for (const w of testLearnedWords) {
    try {
      await pool.query(`DELETE FROM learned_words WHERE word = $1`, [w]);
    } catch {
      // ignore
    }
  }
  await closePool();
});

async function jsonReq<T = any>(
  path: string,
  init: RequestInit = {},
): Promise<{ status: number; body: T }> {
  const res = await app.request(path, init);
  const body = (await res.json()) as T;
  return { status: res.status, body };
}

test('Brainbow Dictionary API & online learning suite', async (t) => {
  await t.test('1. Built-in 4-letter dictionary includes uncommon real English words', () => {
    assert.ok(BASE_FOUR_LETTER_WORDS.size >= 5000, `Expected >=5000 base words, got ${BASE_FOUR_LETTER_WORDS.size}`);
    for (const w of ['TILL', 'DILL', 'RILL', 'NILL', 'SILL', 'GILL', 'BURL', 'ADZE', 'WOLD', 'MEWL', 'ORZO', 'GHEE']) {
      assert.equal(BASE_FOUR_LETTER_WORDS.has(w), true, `Expected ${w} in built-in dictionary`);
    }
    assert.equal(BASE_FOUR_LETTER_WORDS.has('QXZJ'), false);
  });

  await t.test('2. Definition filter rejects acronyms, initialisms, misspellings & all-caps variants', () => {
    assert.equal(isValidDefinitionText('An aromatic herb (Anethum graveolens).'), true);
    assert.equal(isValidDefinitionText('(military) Initialism of Air Self-Defense Force'), false);
    assert.equal(isValidDefinitionText('Alternative spelling of HTTP'), false);
    assert.equal(isValidDefinitionText('Misspelling of receive.'), false);
    assert.equal(isValidDefinitionText('Abbreviation of television.'), false);
  });

  await t.test('3. GET /v1/dictionary/check validates input format and built-in words immediately', async () => {
    const badLen = await jsonReq('/v1/dictionary/check?word=AB');
    assert.equal(badLen.status, 400);

    const same4 = await jsonReq('/v1/dictionary/check?word=ZZZZ');
    assert.equal(same4.status, 200);
    assert.equal(same4.body.valid, false);

    const dill = await jsonReq('/v1/dictionary/check?word=dill');
    assert.equal(dill.status, 200);
    assert.equal(dill.body.valid, true);
    assert.equal(dill.body.source, 'builtin');

    const till = await jsonReq('/v1/dictionary/check?word=TILL');
    assert.equal(till.status, 200);
    assert.equal(till.body.valid, true);
    assert.equal(till.body.source, 'builtin');
  });

  await t.test('4. GET /v1/dictionary/check rejects gibberish words cleanly', async () => {
    const fake = await jsonReq('/v1/dictionary/check?word=QXZJ');
    assert.equal(fake.status, 200);
    assert.equal(fake.body.valid, false);
  });

  await t.test('5. GET /v1/dictionary/check learns unfamiliar real English words online and shares via /v1/dictionary/learned', async () => {
    // Ensure clean slate before testing online learning
    await pool.query(`DELETE FROM learned_words WHERE word = 'BOOP'`);
    assert.equal(BASE_FOUR_LETTER_WORDS.has('BOOP'), false);

    const first = await jsonReq('/v1/dictionary/check?word=BOOP');
    assert.equal(first.status, 200);
    assert.equal(first.body.valid, true);
    assert.equal(first.body.learned, true);
    assert.equal(first.body.source, 'online');
    assert.ok(typeof first.body.definition === 'string' && first.body.definition.length > 0);

    // Second lookup must hit PostgreSQL learned_words cache immediately
    const second = await jsonReq('/v1/dictionary/check?word=BOOP');
    assert.equal(second.status, 200);
    assert.equal(second.body.valid, true);
    assert.equal(second.body.source, 'learned');

    // Public learned endpoint must include BOOP so clients sync it
    const list = await jsonReq('/v1/dictionary/learned');
    assert.equal(list.status, 200);
    assert.ok(Array.isArray(list.body.words));
    assert.ok(list.body.words.some((w: { word: string }) => w.word === 'BOOP'));
  });
});

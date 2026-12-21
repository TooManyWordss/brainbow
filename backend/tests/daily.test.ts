import 'dotenv/config';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test, { after } from 'node:test';
import { app } from '../src/app.js';
import { closePool, pool } from '../src/db/pool.js';
import { GAMES } from '../src/shared/catalog.js';

const createdUserIds: string[] = [];
const touchedDates: string[] = [];

function addDaysUtc(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d! + deltaDays));
  return dt.toISOString().slice(0, 10);
}

async function reqJson<T = any>(
  path: string,
  init: RequestInit = {},
): Promise<{ status: number; body: T; headers: Headers }> {
  const res = await app.request(path, init);
  const text = await res.text();
  const body = text ? (JSON.parse(text) as T) : (null as T);
  return { status: res.status, body, headers: res.headers };
}

after(async () => {
  for (const uid of createdUserIds) {
    try {
      await pool.query(`DELETE FROM users WHERE id = $1`, [uid]);
    } catch {
      // ignore
    }
  }
  for (const d of touchedDates) {
    try {
      await pool.query(`DELETE FROM daily_puzzles WHERE play_date = $1`, [d]);
    } catch {
      // ignore
    }
  }
  await closePool();
});

test('Daily puzzle generation, freezing, caching, admin overrides & telemetry', async (t) => {
  const today = new Date().toISOString().slice(0, 10);
  const archiveTestDate = '2019-06-15'; // isolated historic date cleaned up in after()
  const draftTestDate = addDaysUtc(today, 25); // isolated future draft date cleaned up in after()
  const farFutureDate = addDaysUtc(today, 10);
  touchedDates.push(archiveTestDate, draftTestDate, addDaysUtc(draftTestDate, 1));

  // Ensure an admin key is configured in process.env for this test run
  const prevAdminKey = process.env.ADMIN_API_KEY;
  const adminKey = prevAdminKey && prevAdminKey.trim() ? prevAdminKey.trim() : `test-admin-${randomUUID()}`;
  if (!prevAdminKey) process.env.ADMIN_API_KEY = adminKey;

  const prevCronSecret = process.env.CRON_SECRET;
  const cronSecret = prevCronSecret && prevCronSecret.trim() ? prevCronSecret.trim() : `test-cron-${randomUUID()}`;
  if (!prevCronSecret) process.env.CRON_SECRET = cronSecret;

  let firstEtag = '';
  let firstRipplePuzzleId = '';
  let firstRippleJson = '';

  await t.test('1. GET /v1/daily/:date rejects invalid & far-future dates', async () => {
    const bad = await reqJson('/v1/daily/not-a-date');
    assert.equal(bad.status, 400);

    const future = await reqJson(`/v1/daily/${farFutureDate}`);
    assert.equal(future.status, 403);
    assert.equal(future.body.error, 'date_in_future');
  });

  await t.test('2. GET /v1/daily/:date generates, freezes & caches all 22 puzzles with ETag + 304', async () => {
    const res1 = await reqJson(`/v1/daily/${archiveTestDate}`);
    assert.equal(res1.status, 200);
    assert.equal(res1.body.date, archiveTestDate);
    assert.ok(res1.body.puzzles && typeof res1.body.puzzles === 'object');

    const keys = Object.keys(res1.body.puzzles);
    assert.equal(keys.length, GAMES.length, `expected all ${GAMES.length} games`);

    for (const g of GAMES) {
      const p = res1.body.puzzles[g.id];
      assert.ok(p, `missing puzzle for ${g.id}`);
      assert.ok(typeof p.puzzleId === 'string' && p.puzzleId.length > 0);
      assert.ok(Number.isInteger(p.level) && p.level >= 0 && p.level <= 4);
      assert.ok(p.puzzle && typeof p.puzzle === 'object');
    }

    firstEtag = res1.headers.get('etag') || '';
    assert.ok(firstEtag.length > 0, 'ETag header must be set');
    const cc = res1.headers.get('cache-control') || '';
    assert.ok(cc.includes('immutable'), 'past date must use immutable Cache-Control');

    firstRipplePuzzleId = res1.body.puzzles.ripple.puzzleId;
    firstRippleJson = JSON.stringify(res1.body.puzzles.ripple.puzzle);

    // Conditional 304 Not Modified
    const res304 = await app.request(`/v1/daily/${archiveTestDate}`, {
      headers: { 'If-None-Match': firstEtag },
    });
    assert.equal(res304.status, 304);

    // Re-requesting returns identical frozen puzzleId and puzzle JSON
    const res2 = await reqJson(`/v1/daily/${archiveTestDate}`);
    assert.equal(res2.status, 200);
    assert.equal(res2.body.puzzles.ripple.puzzleId, firstRipplePuzzleId);
    assert.equal(JSON.stringify(res2.body.puzzles.ripple.puzzle), firstRippleJson);
  });

  await t.test('3. POST /v1/admin/daily/generate accepts Bearer CRON_SECRET and populates draft days', async () => {
    const unauth = await reqJson('/v1/admin/daily/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ daysAhead: 1, startDate: draftTestDate }),
    });
    assert.equal(unauth.status, 401);

    const gen = await reqJson('/v1/admin/daily/generate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cronSecret}`,
      },
      body: JSON.stringify({ daysAhead: 1, startDate: draftTestDate }),
    });
    assert.equal(gen.status, 200);
    assert.equal(gen.body.ok, true);
    assert.equal(gen.body.daysProcessed, 2);

    const preview = await reqJson(`/v1/admin/daily?from=${draftTestDate}&to=${draftTestDate}`, {
      headers: { 'X-Admin-Key': adminKey },
    });
    assert.equal(preview.status, 200);
    assert.equal(preview.body.days.length, 1);
    assert.equal(preview.body.days[0].puzzles.length, GAMES.length);
  });

  await t.test('4. Admin lock blocks unforced regenerate (409) and forced regenerate replaces puzzle with a fresh fingerprint', async () => {
    // Lock ripple on draftTestDate
    const lockRes = await reqJson(`/v1/admin/daily/${draftTestDate}/ripple/lock`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Key': adminKey },
      body: JSON.stringify({ locked: true }),
    });
    assert.equal(lockRes.status, 200);
    assert.equal(lockRes.body.status, 'locked');

    const beforeRow = await pool.query<{ puzzle_id: string; fingerprint: string }>(
      `SELECT puzzle_id, fingerprint FROM daily_puzzles WHERE play_date = $1 AND game_id = 'ripple'`,
      [draftTestDate],
    );
    const oldFp = beforeRow.rows[0]!.fingerprint;
    const oldPid = beforeRow.rows[0]!.puzzle_id;

    // Unforced regen must be rejected with 409
    const blocked = await reqJson(`/v1/admin/daily/${draftTestDate}/ripple/regenerate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Key': adminKey },
      body: JSON.stringify({ force: false }),
    });
    assert.equal(blocked.status, 409);
    assert.equal(blocked.body.error, 'puzzle_locked');

    // Forced regen replaces with a new puzzleId & fingerprint
    const forced = await reqJson(`/v1/admin/daily/${draftTestDate}/ripple/regenerate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Key': adminKey },
      body: JSON.stringify({ force: true }),
    });
    assert.equal(forced.status, 200);
    assert.equal(forced.body.ok, true);
    assert.notEqual(forced.body.puzzleId, oldPid);

    const afterRow = await pool.query<{ fingerprint: string }>(
      `SELECT fingerprint FROM daily_puzzles WHERE play_date = $1 AND game_id = 'ripple'`,
      [draftTestDate],
    );
    assert.notEqual(afterRow.rows[0]!.fingerprint, oldFp);
  });

  await t.test('5. Sync run_completed records puzzle_id & calibration endpoint succeeds', async () => {
    const recentDate = addDaysUtc(today, -1);
    const recentDaily = await reqJson(`/v1/daily/${recentDate}`);
    assert.equal(recentDaily.status, 200);
    const recentRipplePuzzleId = recentDaily.body.puzzles.ripple.puzzleId as string;
    assert.ok(recentRipplePuzzleId && recentRipplePuzzleId.startsWith(`${recentDate}:ripple:`));

    const auth = await reqJson('/v1/auth/anonymous', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ timezone: 'UTC', displayName: 'DailyTester', countryFlag: '🌐' }),
    });
    assert.equal(auth.status, 201);
    const token = auth.body.token as string;
    const userId = auth.body.userId as string;
    createdUserIds.push(userId);

    const syncRes = await reqJson('/v1/sync/events', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        events: [
          {
            type: 'run_completed',
            idempotencyKey: `daily-test-${randomUUID()}`,
            playDate: recentDate,
            gameId: 'ripple',
            puzzleId: recentRipplePuzzleId,
            score: 92,
            durationSec: 28,
            hintsUsed: 0,
          },
        ],
      }),
    });
    assert.equal(syncRes.status, 200);

    const runRow = await pool.query<{ puzzle_id: string | null }>(
      `SELECT puzzle_id FROM puzzle_runs WHERE user_id = $1 AND play_date = $2 AND game_id = 'ripple'`,
      [userId, recentDate],
    );
    assert.equal(runRow.rows[0]?.puzzle_id, recentRipplePuzzleId);

    const cal = await reqJson('/v1/admin/calibration?refresh=1', {
      headers: { 'X-Admin-Key': adminKey },
    });
    assert.equal(cal.status, 200);
    assert.ok(Array.isArray(cal.body.rows));
  });
});

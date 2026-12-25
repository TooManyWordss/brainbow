import 'dotenv/config';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test, { after } from 'node:test';
import { app } from '../src/app.js';
import { closePool, pool } from '../src/db/pool.js';
import {
  HINT_COST,
  STARTER_GOLD,
  baseGold,
  computeIntelLevel,
  computeMindScore,
  dayDiff,
  xpGain,
} from '../src/shared/catalog.js';

const createdUserIds: string[] = [];

after(async () => {
  // Safety net: ensure any leaked test users are removed even if a test fails mid-way
  for (const uid of createdUserIds) {
    try {
      await pool.query(`DELETE FROM users WHERE id = $1`, [uid]);
    } catch {
      // ignore
    }
  }
  await closePool();
});

async function jsonReq<T = any>(
  path: string,
  init: RequestInit = {},
): Promise<{ status: number; body: T; headers: Headers }> {
  const res = await app.request(path, init);
  const body = (await res.json()) as T;
  return { status: res.status, body, headers: res.headers };
}

function addDaysUtc(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d! + deltaDays));
  return dt.toISOString().slice(0, 10);
}

test('Brainbow live Neon API end-to-end suite', async (t) => {
  const today = new Date().toISOString().slice(0, 10);
  const testRunPrefix = `test-${randomUUID()}`;
  let token = '';
  let userId = '';
  let expectedCoins = STARTER_GOLD;
  let expectedPoints = 0;
  let expectedXpLinguistic = 0;

  // 1. Health check
  await t.test('1. GET /health verifies live Neon DB connectivity', async () => {
    const res = await jsonReq('/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.ok, true);
    assert.equal(res.body.db, 'up');
  });

  // 2. Anonymous auth & bootstrap
  await t.test('2. POST /v1/auth/anonymous creates user with 20 starter gold, audit event & platform', async () => {
    const res = await jsonReq('/v1/auth/anonymous', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Brainbow-Platform': 'ios',
        'X-Brainbow-Version': '1.2.3',
      },
      body: JSON.stringify({
        timezone: 'UTC',
        displayName: 'TestPilot',
        countryFlag: '🇵🇭',
      }),
    });
    assert.equal(res.status, 201);
    assert.ok(typeof res.body.token === 'string' && res.body.token.length > 20);
    assert.ok(typeof res.body.userId === 'string' && res.body.userId.length === 36);
    assert.ok(res.headers.get('x-ratelimit-limit'));

    token = res.body.token;
    userId = res.body.userId;
    createdUserIds.push(userId);

    const boot = await jsonReq('/v1/me/bootstrap', {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(boot.status, 200);
    assert.equal(boot.body.userId, userId);
    assert.equal(boot.body.coins, 20);
    assert.equal(boot.body.profile.displayName, 'TestPilot');
    assert.equal(boot.body.profile.countryFlag, '🇵🇭');
    assert.equal(boot.body.profile.mindScore, 70);
    assert.equal(boot.body.solved, 0);
    assert.equal(boot.body.streakN, 0);
    assert.equal(boot.body.streakFreezes, 1);
    assert.deepEqual(boot.body.frozenDates, []);
    assert.ok(boot.body.owned.i.includes('bg:0'));

    // Verify users platform/version/last_login_at/last_seen_at & auth_events register_anon row
    const userMetaRes = await pool.query<{
      platform: string;
      app_version: string | null;
      last_login_at: Date | null;
      last_seen_at: Date | null;
      streak_freezes: number;
    }>(
      `SELECT platform, app_version, last_login_at, last_seen_at, streak_freezes
       FROM users WHERE id = $1`,
      [userId],
    );
    assert.equal(userMetaRes.rows[0]?.platform, 'ios');
    assert.equal(userMetaRes.rows[0]?.app_version, '1.2.3');
    assert.ok(userMetaRes.rows[0]?.last_login_at instanceof Date);
    assert.ok(userMetaRes.rows[0]?.last_seen_at instanceof Date);
    assert.equal(userMetaRes.rows[0]?.streak_freezes, 1);

    const authEvRes = await pool.query<{
      event_type: string;
      platform: string;
      app_version: string | null;
    }>(
      `SELECT event_type, platform, app_version FROM auth_events
       WHERE user_id = $1 ORDER BY created_at ASC`,
      [userId],
    );
    // Bootstrap within 30 min of register_anon must be throttled -> only 1 event
    assert.equal(authEvRes.rowCount, 1);
    assert.equal(authEvRes.rows[0]?.event_type, 'register_anon');
    assert.equal(authEvRes.rows[0]?.platform, 'ios');
    assert.equal(authEvRes.rows[0]?.app_version, '1.2.3');
  });

  // 3. First daily solve
  const firstKey = `${testRunPrefix}:run1`;
  const gameId = 'ripple'; // pure linguistic (w=1)
  const dlv = dayDiff(today, gameId);
  const firstScore = 80;
  const firstGold = baseGold(firstScore, dlv, false);
  const firstXp = xpGain(firstScore, dlv, 1);

  await t.test('3. First daily solve credits full points, full gold, +1 solve, +1 streak, XP & Mind score', async () => {
    const res = await jsonReq('/v1/sync/events', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        events: [
          {
            id: 'ev-1',
            type: 'run_completed',
            idempotencyKey: firstKey,
            gameId,
            playDate: today,
            score: firstScore,
            durationSec: 45,
            hintsUsed: 0,
          },
        ],
      }),
    });

    assert.equal(res.status, 200);
    assert.equal(res.body.rejected.length, 0);
    assert.equal(res.body.processed.length, 1);

    const p0 = res.body.processed[0];
    assert.equal(p0.duplicate, undefined);
    assert.equal(p0.result.isFirstSolve, true);
    assert.equal(p0.result.difficulty, dlv);
    assert.equal(p0.result.pointsDelta, firstScore);
    assert.equal(p0.result.goldAwarded, firstGold);
    assert.equal(p0.result.xpAwarded.linguistic, firstXp);

    expectedCoins += firstGold;
    expectedPoints += firstScore;
    expectedXpLinguistic += firstXp;

    const expectedLevel = computeIntelLevel(expectedXpLinguistic, firstScore * 1, 1);
    const expectedMind = computeMindScore({ linguistic: expectedLevel });

    const st = res.body.state;
    assert.equal(st.coins, expectedCoins);
    assert.equal(st.profile.totalPoints, expectedPoints);
    assert.equal(st.solved, 1);
    assert.equal(st.streakN, 1);
    assert.equal(st.streakLast, today);
    assert.equal(st.xp.linguistic, expectedXpLinguistic);
    assert.equal(st.intelPerf.linguistic.level, expectedLevel);
    assert.equal(st.profile.mindScore, expectedMind);
    assert.equal(st.days[today][gameId], firstScore);
    assert.equal(st.best[gameId], firstScore);
    assert.deepEqual(st.today.ids, [gameId]);
  });

  // 4. Duplicate idempotencyKey submission
  await t.test('4. Re-submitting same idempotencyKey produces zero double-credit', async () => {
    const res = await jsonReq('/v1/sync/events', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        events: [
          {
            id: 'ev-dup',
            type: 'run_completed',
            idempotencyKey: firstKey,
            gameId,
            playDate: today,
            score: firstScore,
            durationSec: 45,
          },
        ],
      }),
    });

    assert.equal(res.status, 200);
    assert.equal(res.body.rejected.length, 0);
    assert.equal(res.body.processed[0].duplicate, true);
    assert.equal(res.body.state.coins, expectedCoins);
    assert.equal(res.body.state.profile.totalPoints, expectedPoints);
    assert.equal(res.body.state.solved, 1);
    assert.equal(res.body.state.xp.linguistic, expectedXpLinguistic);
  });

  // 5. Replay with LOWER score
  await t.test('5. Replay same game same day with LOWER score yields pointsDelta=0, solved unchanged, capped practice gold', async () => {
    const lowerScore = 50;
    const expectedPracticeGold = Math.max(1, Math.round(baseGold(lowerScore, dlv, false) * 0.25));

    const res = await jsonReq('/v1/sync/events', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        events: [
          {
            id: 'ev-lower',
            type: 'run_completed',
            idempotencyKey: `${testRunPrefix}:run2-lower`,
            gameId,
            playDate: today,
            score: lowerScore,
            durationSec: 30,
          },
        ],
      }),
    });

    assert.equal(res.status, 200);
    assert.equal(res.body.rejected.length, 0);
    const p0 = res.body.processed[0];
    assert.equal(p0.result.isFirstSolve, false);
    assert.equal(p0.result.pointsDelta, 0);
    assert.equal(p0.result.goldAwarded, expectedPracticeGold);
    assert.deepEqual(p0.result.xpAwarded, {});

    expectedCoins += expectedPracticeGold;
    assert.equal(res.body.state.coins, expectedCoins);
    assert.equal(res.body.state.profile.totalPoints, expectedPoints);
    assert.equal(res.body.state.solved, 1);
    assert.equal(res.body.state.xp.linguistic, expectedXpLinguistic);
    assert.equal(res.body.state.days[today][gameId], firstScore);
    assert.equal(res.body.state.paidReplays[today][gameId], 1);
  });

  // 6. Replay with HIGHER score
  await t.test('6. Replay same game same day with HIGHER score adds ONLY delta points & delta XP', async () => {
    const higherScore = 100;
    const expectedPointsDelta = higherScore - firstScore; // 20
    const expectedXpDelta = Math.max(0, xpGain(higherScore, dlv, 1) - xpGain(firstScore, dlv, 1));
    const improvementGold = Math.max(
      0,
      baseGold(higherScore, dlv, false) - baseGold(firstScore, dlv, false),
    );
    const practiceGold = Math.max(1, Math.round(baseGold(higherScore, dlv, false) * 0.25));
    const expectedReplayGold = Math.max(improvementGold, practiceGold);

    const res = await jsonReq('/v1/sync/events', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        events: [
          {
            id: 'ev-higher',
            type: 'run_completed',
            idempotencyKey: `${testRunPrefix}:run3-higher`,
            gameId,
            playDate: today,
            score: higherScore,
            durationSec: 40,
          },
        ],
      }),
    });

    assert.equal(res.status, 200);
    assert.equal(res.body.rejected.length, 0);
    const p0 = res.body.processed[0];
    assert.equal(p0.result.isFirstSolve, false);
    assert.equal(p0.result.pointsDelta, expectedPointsDelta);
    assert.equal(p0.result.goldAwarded, expectedReplayGold);
    if (expectedXpDelta > 0) {
      assert.equal(p0.result.xpAwarded.linguistic, expectedXpDelta);
    }

    expectedCoins += expectedReplayGold;
    expectedPoints += expectedPointsDelta;
    expectedXpLinguistic += expectedXpDelta;

    assert.equal(res.body.state.coins, expectedCoins);
    assert.equal(res.body.state.profile.totalPoints, expectedPoints);
    assert.equal(res.body.state.solved, 1);
    assert.equal(res.body.state.xp.linguistic, expectedXpLinguistic);
    assert.equal(res.body.state.days[today][gameId], higherScore);
    assert.equal(res.body.state.paidReplays[today][gameId], 2);
  });

  // 7. Spend a hint (-5 gold) and buy a cosmetic item (bg:1 costs 30 gold)
  await t.test('7. Spending hint & buying cosmetic updates wallet_ledger and user_inventory atomically', async () => {
    // Ensure we have enough gold to buy bg:1 (30) + hint (5) = 35; if not, solve one more game first
    if (expectedCoins < 35) {
      const bonusGame = 'tumble';
      const bonusDlv = dayDiff(today, bonusGame);
      const bonusGold = baseGold(100, bonusDlv, false);
      const bonusRes = await jsonReq('/v1/sync/events', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          events: [
            {
              type: 'run_completed',
              idempotencyKey: `${testRunPrefix}:run-bonus-gold`,
              gameId: bonusGame,
              playDate: today,
              score: 100,
              durationSec: 20,
            },
          ],
        }),
      });
      assert.equal(bonusRes.status, 200);
      expectedCoins += bonusGold;
      expectedPoints += 100;
    }

    const hintRef = `${testRunPrefix}:hint1`;
    const buyRef = `${testRunPrefix}:buy1`;
    const res = await jsonReq('/v1/sync/events', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        events: [
          {
            id: 'ev-hint',
            type: 'hint_spent',
            refId: hintRef,
            gameId,
            playDate: today,
          },
          {
            id: 'ev-buy',
            type: 'cosmetic_buy',
            refId: buyRef,
            items: ['hair:quiff'], // price = 30
            equip: true,
          },
        ],
      }),
    });

    assert.equal(res.status, 200);
    assert.equal(res.body.rejected.length, 0);
    assert.equal(res.body.processed.length, 2);

    expectedCoins -= HINT_COST + 30;
    assert.equal(res.body.state.coins, expectedCoins);
    assert.ok(res.body.state.owned.i.includes('hair:quiff'));
    assert.equal(res.body.state.profile.avatar.hair, 'quiff');

    // Verify wallet_ledger rows in Neon DB directly (both rows share tx timestamp, so key by reason)
    const ledgerRes = await pool.query<{ reason: string; delta: number; balance_after: number }>(
      `SELECT reason, delta, balance_after FROM wallet_ledger
       WHERE user_id = $1 AND reason IN ('hint_spend', 'cosmetic_buy')`,
      [userId],
    );
    assert.equal(ledgerRes.rows.length, 2);
    const byReason = new Map(ledgerRes.rows.map((r) => [r.reason, r]));
    assert.equal(byReason.get('hint_spend')?.delta, -5);
    assert.equal(byReason.get('cosmetic_buy')?.delta, -30);
    assert.equal(byReason.get('cosmetic_buy')?.balance_after, expectedCoins);

    // Verify user_inventory row directly
    const invRes = await pool.query<{ item_key: string; price_paid: number }>(
      `SELECT item_key, price_paid FROM user_inventory
       WHERE user_id = $1 AND item_key = 'hair:quiff'`,
      [userId],
    );
    assert.equal(invRes.rowCount, 1);
    assert.equal(invRes.rows[0]?.price_paid, 30);
  });

  // 8. Leaderboards (global, country, weekly)
  await t.test('8. GET /v1/leaderboard returns user with exact rank for global, country & weekly', async () => {
    // Ranks only take plays the server saw start (tests/launch.test.ts covers how); here just the ordering
    await pool.query(`UPDATE profiles SET rank_points = total_points WHERE user_id = $1`, [userId]);
    await pool.query(`UPDATE puzzle_runs SET rank_points = points_awarded WHERE user_id = $1`, [userId]);
    const globalLb = await jsonReq('/v1/leaderboard?scope=global&limit=100', {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(globalLb.status, 200);
    assert.equal(globalLb.body.scope, 'global');
    assert.ok(Array.isArray(globalLb.body.rows));
    assert.equal(globalLb.body.me.userId, userId);
    assert.equal(typeof globalLb.body.me.rank, 'number');
    assert.ok(globalLb.body.me.rank >= 1);
    assert.equal(globalLb.body.me.totalPoints, expectedPoints);

    const countryLb = await jsonReq(
      `/v1/leaderboard?scope=country&country=${encodeURIComponent('🇵🇭')}&limit=100`,
      { headers: { Authorization: `Bearer ${token}` } },
    );
    assert.equal(countryLb.status, 200);
    assert.equal(countryLb.body.scope, 'country');
    assert.equal(countryLb.body.me.userId, userId);
    assert.equal(typeof countryLb.body.me.rank, 'number');
    assert.ok(countryLb.body.rows.some((r: any) => r.userId === userId));

    const weeklyLb = await jsonReq('/v1/leaderboard?scope=weekly&limit=100', {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(weeklyLb.status, 200);
    assert.equal(weeklyLb.body.scope, 'weekly');
    assert.equal(weeklyLb.body.me.userId, userId);
    assert.equal(typeof weeklyLb.body.me.rank, 'number');
    assert.equal(weeklyLb.body.me.totalPoints, expectedPoints);
  });

  // 9. RevenueCat webhooks (gold pack + idempotent retry + Plus subscription)
  await t.test('9. POST /v1/webhooks/revenuecat credits gold pack idempotently & activates Brainbow Plus', async () => {
    const rcSecret = process.env.REVENUECAT_WEBHOOK_SECRET!;
    assert.ok(rcSecret, 'REVENUECAT_WEBHOOK_SECRET must be set');

    // Unauthorized attempt rejected
    const badAuth = await jsonReq('/v1/webhooks/revenuecat', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer wrong-secret',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ event: { type: 'NON_RENEWING_PURCHASE', app_user_id: userId, product_id: 'brainbow_gold_150' } }),
    });
    assert.equal(badAuth.status, 401);

    // Gold pack purchase (+150)
    const goldTxId = `${testRunPrefix}:rc-gold-tx-1`;
    const goldPayload = {
      api_version: '1.0',
      event: {
        type: 'NON_RENEWING_PURCHASE',
        id: `${testRunPrefix}:ev-gold-1`,
        app_user_id: userId,
        product_id: 'brainbow_gold_150',
        transaction_id: goldTxId,
        store: 'APP_STORE',
      },
    };

    const goldRes1 = await jsonReq('/v1/webhooks/revenuecat', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${rcSecret}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(goldPayload),
    });
    assert.equal(goldRes1.status, 200);
    assert.equal(goldRes1.body.ok, true);
    assert.equal(goldRes1.body.duplicate, false);
    assert.equal(goldRes1.body.goldCredited, 150);
    expectedCoins += 150;
    assert.equal(goldRes1.body.balanceAfter, expectedCoins);

    // Replay same gold webhook -> strictly idempotent (zero double credit!)
    const goldRes2 = await jsonReq('/v1/webhooks/revenuecat', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${rcSecret}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(goldPayload),
    });
    assert.equal(goldRes2.status, 200);
    assert.equal(goldRes2.body.duplicate, true);
    assert.equal(goldRes2.body.goldCredited, 0);
    assert.equal(goldRes2.body.balanceAfter, expectedCoins);

    // Plus monthly subscription activation
    const futureExpiryMs = Date.now() + 30 * 86_400_000;
    const plusRes = await jsonReq('/v1/webhooks/revenuecat', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${rcSecret}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        api_version: '1.0',
        event: {
          type: 'INITIAL_PURCHASE',
          id: `${testRunPrefix}:ev-plus-1`,
          app_user_id: userId,
          product_id: 'brainbow_plus_monthly',
          transaction_id: `${testRunPrefix}:rc-plus-tx-1`,
          store: 'PLAY_STORE',
          expiration_at_ms: futureExpiryMs,
        },
      }),
    });
    assert.equal(plusRes.status, 200);
    assert.equal(plusRes.body.ok, true);
    assert.equal(plusRes.body.isPlus, true);
    assert.equal(plusRes.body.plan, 'monthly');

    const bootAfter = await jsonReq('/v1/me/bootstrap', {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(bootAfter.status, 200);
    assert.equal(bootAfter.body.coins, expectedCoins);
    assert.equal(bootAfter.body.profile.isPlus, true);
    assert.equal(bootAfter.body.profile.plusPlan, 'monthly');
  });

  // 9b. Profile update, self_eval, time_logged, archive & auth/link
  await t.test('9b. profile_updated, self_eval, time_logged, /v1/me/archive & /v1/auth/link work end-to-end', async () => {
    const syncRes = await jsonReq('/v1/sync/events', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        events: [
          {
            type: 'profile_updated',
            displayName: '  BrainStar  ',
            countryFlag: '🇵🇭',
            avatar: { hair: 'quiff', hat: 'crown' }, // user is Plus so crown stays; sanitized
          },
          {
            type: 'self_eval',
            scores: {
              linguistic: 80,
              logical: 75,
              interpersonal: 60,
              intrapersonal: 70,
              musical: 50,
              spatial: 85,
              naturalistic: 65,
              kinaesthetic: 55,
            },
          },
          {
            type: 'time_logged',
            playDate: today,
            seconds: 9999, // capped at 1800
          },
        ],
      }),
    });
    assert.equal(syncRes.status, 200);
    assert.equal(syncRes.body.rejected.length, 0);
    assert.equal(syncRes.body.state.profile.displayName, 'BrainStar');
    assert.equal(syncRes.body.state.selfEval.linguistic, 80);
    assert.equal(syncRes.body.state.selfEval.spatial, 85);
    assert.ok(syncRes.body.state.time[today] >= 1800);

    const month = today.slice(0, 7);
    const archRes = await jsonReq(`/v1/me/archive?month=${month}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(archRes.status, 200);
    assert.equal(archRes.body.month, month);
    assert.equal(archRes.body.days[today][gameId], 100);
    assert.ok(archRes.body.time[today] >= 1800);

    const linkRes = await jsonReq('/v1/auth/link', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        'X-Brainbow-Platform': 'android',
        'X-Brainbow-Version': '1.2.4',
      },
      body: JSON.stringify({
        provider: 'apple',
        providerSub: `apple-sub-${testRunPrefix}`,
        email: 'pilot@example.com',
      }),
    });
    assert.equal(linkRes.status, 200);
    assert.equal(linkRes.body.userId, userId);
    assert.equal(linkRes.body.provider, 'apple');
    token = linkRes.body.token;

    // Verify link_apple auth_event and updated platform/app_version
    const linkEvRes = await pool.query<{
      event_type: string;
      platform: string;
      app_version: string | null;
    }>(
      `SELECT event_type, platform, app_version FROM auth_events
       WHERE user_id = $1 AND event_type = 'link_apple'`,
      [userId],
    );
    assert.equal(linkEvRes.rowCount, 1);
    assert.equal(linkEvRes.rows[0]?.platform, 'android');
    assert.equal(linkEvRes.rows[0]?.app_version, '1.2.4');
  });

  // 9c. Streak Freeze + 7-day Archive gate + Plus freeze refill
  await t.test('9c. Streak Freeze saves a 2-day gap & 7-day archive gate enforces Plus', async () => {
    const createRes = await jsonReq('/v1/auth/anonymous', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Brainbow-Platform': 'web',
        'X-Brainbow-Version': '2.0.0',
      },
      body: JSON.stringify({
        timezone: 'UTC',
        displayName: 'FreezeTester',
        countryFlag: '🇯🇵',
      }),
    });
    assert.equal(createRes.status, 201);
    const freezeToken = createRes.body.token as string;
    const freezeUserId = createRes.body.userId as string;
    createdUserIds.push(freezeUserId);

    // Simulate a 5-day streak whose last solved date was 2 days ago (1 day missed = yesterday)
    const twoDaysAgo = addDaysUtc(today, -2);
    const yesterday = addDaysUtc(today, -1);
    await pool.query(
      `UPDATE profiles
       SET streak_current = 5, streak_best = 5, streak_last_date = $1::date
       WHERE user_id = $2`,
      [twoDaysAgo, freezeUserId],
    );

    const freezeSync = await jsonReq('/v1/sync/events', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${freezeToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        events: [
          {
            id: 'ev-freeze-save',
            type: 'run_completed',
            idempotencyKey: `${testRunPrefix}:freeze-save`,
            gameId: 'ripple',
            playDate: today,
            score: 85,
            durationSec: 25,
          },
        ],
      }),
    });
    assert.equal(freezeSync.status, 200);
    assert.equal(freezeSync.body.rejected.length, 0);
    assert.equal(freezeSync.body.processed[0].result.usedStreakFreeze, true);
    assert.equal(freezeSync.body.state.streakN, 6);
    assert.equal(freezeSync.body.state.streakLast, today);
    assert.equal(freezeSync.body.state.streakFreezes, 0);
    assert.ok(freezeSync.body.state.frozenDates.includes(yesterday));

    // Verify streak_freeze_uses row in Neon DB directly
    const freezeDbRes = await pool.query<{ frozen_date: string }>(
      `SELECT frozen_date FROM streak_freeze_uses WHERE user_id = $1`,
      [freezeUserId],
    );
    assert.equal(freezeDbRes.rowCount, 1);
    assert.equal(freezeDbRes.rows[0]?.frozen_date, yesterday);

    // Archive >7 days rejected for free user
    const oldArchiveDate = addDaysUtc(today, -10);
    const recentArchiveDate = addDaysUtc(today, -5);
    const olderMonthDate = addDaysUtc(today, -45);
    const olderMonth = olderMonthDate.slice(0, 7);

    const freeArchMonth = await jsonReq(`/v1/me/archive?month=${olderMonth}`, {
      headers: { Authorization: `Bearer ${freezeToken}` },
    });
    assert.equal(freeArchMonth.status, 200);
    assert.equal(freeArchMonth.body.plusLocked, true);
    assert.equal(freeArchMonth.body.freeWindowDays, 7);

    const archiveAttempt = await jsonReq('/v1/sync/events', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${freezeToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        events: [
          {
            id: 'ev-old-locked',
            type: 'run_completed',
            idempotencyKey: `${testRunPrefix}:old-archive-locked`,
            gameId: 'ripple',
            playDate: oldArchiveDate,
            score: 90,
            durationSec: 20,
          },
          {
            id: 'ev-recent-ok',
            type: 'run_completed',
            idempotencyKey: `${testRunPrefix}:recent-archive-ok`,
            gameId: 'ripple',
            playDate: recentArchiveDate,
            score: 90,
            durationSec: 20,
          },
        ],
      }),
    });
    assert.equal(archiveAttempt.status, 200);
    assert.equal(archiveAttempt.body.rejected.length, 1);
    assert.equal(archiveAttempt.body.rejected[0].id, 'ev-old-locked');
    assert.equal(archiveAttempt.body.rejected[0].reason, 'plus_required_archive');
    assert.equal(archiveAttempt.body.processed.length, 1);
    assert.equal(archiveAttempt.body.processed[0].id, 'ev-recent-ok');

    // Activate Plus via RevenueCat -> refills streakFreezes from 0 to 2 & unlocks >7d archive
    const rcSecret = process.env.REVENUECAT_WEBHOOK_SECRET!;
    const plusActivate = await jsonReq('/v1/webhooks/revenuecat', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${rcSecret}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        api_version: '1.0',
        event: {
          type: 'INITIAL_PURCHASE',
          id: `${testRunPrefix}:ev-freeze-plus`,
          app_user_id: freezeUserId,
          product_id: 'brainbow_plus_annual',
          transaction_id: `${testRunPrefix}:rc-freeze-plus-tx`,
          store: 'APP_STORE',
          expiration_at_ms: Date.now() + 365 * 86_400_000,
        },
      }),
    });
    assert.equal(plusActivate.status, 200);
    assert.equal(plusActivate.body.isPlus, true);

    const plusBoot = await jsonReq('/v1/me/bootstrap', {
      headers: { Authorization: `Bearer ${freezeToken}` },
    });
    assert.equal(plusBoot.status, 200);
    assert.equal(plusBoot.body.profile.isPlus, true);
    assert.equal(plusBoot.body.streakFreezes, 2);

    const plusArchMonth = await jsonReq(`/v1/me/archive?month=${olderMonth}`, {
      headers: { Authorization: `Bearer ${freezeToken}` },
    });
    assert.equal(plusArchMonth.status, 200);
    assert.equal(plusArchMonth.body.plusLocked, false);

    // Now the >7 days archive play succeeds!
    const oldUnlocked = await jsonReq('/v1/sync/events', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${freezeToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        events: [
          {
            id: 'ev-old-unlocked',
            type: 'run_completed',
            idempotencyKey: `${testRunPrefix}:old-archive-unlocked`,
            gameId: 'ripple',
            playDate: oldArchiveDate,
            score: 95,
            durationSec: 22,
          },
        ],
      }),
    });
    assert.equal(oldUnlocked.status, 200);
    assert.equal(oldUnlocked.body.rejected.length, 0);
    assert.equal(oldUnlocked.body.processed.length, 1);
    assert.equal(oldUnlocked.body.processed[0].result.isFirstSolve, true);

    // Link via Google & verify link_google auth_event
    const googleLink = await jsonReq('/v1/auth/link', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${freezeToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        provider: 'google',
        providerSub: `google-sub-${testRunPrefix}`,
        email: 'freeze@example.com',
      }),
    });
    assert.equal(googleLink.status, 200);
    const gEv = await pool.query(
      `SELECT id FROM auth_events WHERE user_id = $1 AND event_type = 'link_google'`,
      [freezeUserId],
    );
    assert.equal(gEv.rowCount, 1);

    // Delete FreezeTester cleanly via DELETE /v1/me
    const delFreeze = await jsonReq('/v1/me', {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${googleLink.body.token}` },
    });
    assert.equal(delFreeze.status, 200);

    const checkFreezeRows = await pool.query(
      `SELECT user_id FROM streak_freeze_uses WHERE user_id = $1`,
      [freezeUserId],
    );
    assert.equal(checkFreezeRows.rowCount, 0);
    const checkAuthRows = await pool.query(
      `SELECT id FROM auth_events WHERE user_id = $1`,
      [freezeUserId],
    );
    assert.equal(checkAuthRows.rowCount, 0);

    const fIdx = createdUserIds.indexOf(freezeUserId);
    if (fIdx !== -1) createdUserIds.splice(fIdx, 1);
  });

  // 9d. Founder Admin Overview endpoint
  await t.test('9d. GET /v1/admin/overview enforces X-Admin-Key and returns live metrics', async () => {
    const adminKey = process.env.ADMIN_API_KEY;
    assert.ok(adminKey, 'ADMIN_API_KEY must be set');

    const missingKey = await jsonReq('/v1/admin/overview');
    assert.equal(missingKey.status, 401);

    const wrongKey = await jsonReq('/v1/admin/overview', {
      headers: { 'X-Admin-Key': 'wrong-admin-key-value' },
    });
    assert.equal(wrongKey.status, 401);

    const okRes = await jsonReq('/v1/admin/overview', {
      headers: { 'X-Admin-Key': adminKey },
    });
    assert.equal(okRes.status, 200);
    assert.equal(typeof okRes.body.totals.users, 'number');
    assert.ok(okRes.body.totals.users >= 1);
    assert.equal(typeof okRes.body.totals.linkedUsers, 'number');
    assert.ok(okRes.body.totals.linkedUsers >= 1);
    assert.equal(typeof okRes.body.totals.plusActive, 'number');
    assert.ok(okRes.body.totals.plusActive >= 1);
    assert.equal(typeof okRes.body.totals.totalRuns, 'number');
    assert.ok(okRes.body.totals.totalRuns >= 1);
    assert.equal(typeof okRes.body.totals.totalPoints, 'number');
    assert.equal(typeof okRes.body.activity.newToday, 'number');
    assert.equal(typeof okRes.body.activity.new7d, 'number');
    assert.equal(typeof okRes.body.activity.dau, 'number');
    assert.equal(typeof okRes.body.activity.wau, 'number');
    assert.equal(typeof okRes.body.activity.mau, 'number');
    assert.ok(Array.isArray(okRes.body.topGames));
    assert.ok(okRes.body.topGames.length >= 1);
    assert.ok(Array.isArray(okRes.body.recentAuthEvents));
    assert.ok(
      okRes.body.recentAuthEvents.some(
        (ev: any) => ev.userId === userId && ev.eventType === 'link_apple',
      ),
    );
  });

  // 10. Account deletion (App Store 5.1.1(v) + clean Neon DB)
  await t.test('10. DELETE /v1/me removes test user and cascades all rows cleanly', async () => {
    const delRes = await jsonReq('/v1/me', {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(delRes.status, 200);
    assert.equal(delRes.body.ok, true);

    // Token must now be rejected
    const bootAfterDel = await jsonReq('/v1/me/bootstrap', {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(bootAfterDel.status, 401);

    // Verify cascade removed user from Neon DB
    const checkUser = await pool.query(`SELECT id FROM users WHERE id = $1`, [userId]);
    assert.equal(checkUser.rowCount, 0);
    const checkRuns = await pool.query(`SELECT id FROM puzzle_runs WHERE user_id = $1`, [userId]);
    assert.equal(checkRuns.rowCount, 0);
    const checkLedger = await pool.query(`SELECT id FROM wallet_ledger WHERE user_id = $1`, [userId]);
    assert.equal(checkLedger.rowCount, 0);
    const checkIap = await pool.query(`SELECT id FROM iap_transactions WHERE user_id = $1`, [userId]);
    assert.equal(checkIap.rowCount, 0);
    const checkAuthEvents = await pool.query(`SELECT id FROM auth_events WHERE user_id = $1`, [userId]);
    assert.equal(checkAuthEvents.rowCount, 0);
    const checkFreezes = await pool.query(`SELECT user_id FROM streak_freeze_uses WHERE user_id = $1`, [userId]);
    assert.equal(checkFreezes.rowCount, 0);

    // Remove from cleanup list since already deleted
    const idx = createdUserIds.indexOf(userId);
    if (idx !== -1) createdUserIds.splice(idx, 1);
  });
});

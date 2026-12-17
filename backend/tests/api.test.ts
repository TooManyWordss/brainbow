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
  await t.test('2. POST /v1/auth/anonymous creates user with 20 starter gold & profile', async () => {
    const res = await jsonReq('/v1/auth/anonymous', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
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
    assert.ok(boot.body.owned.i.includes('bg:0'));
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

    // Remove from cleanup list since already deleted
    const idx = createdUserIds.indexOf(userId);
    if (idx !== -1) createdUserIds.splice(idx, 1);
  });
});

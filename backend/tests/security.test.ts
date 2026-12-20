import 'dotenv/config';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { createApp } from '../src/app.js';
import { closePool, pool } from '../src/db/pool.js';
import { verifyProviderAssertion } from '../src/modules/auth.js';
import { validateStartupEnv } from '../src/shared/env.js';

const app = createApp();
const WEBHOOK_SECRET = process.env.REVENUECAT_WEBHOOK_SECRET || 'brainbow-dev-rc-webhook-secret';
const ADMIN_KEY = process.env.ADMIN_API_KEY || 'brainbow-dev-admin-key-2026';

async function jsonReq(
  path: string,
  opts: {
    method?: string;
    token?: string;
    body?: unknown;
    headers?: Record<string, string>;
  } = {},
) {
  const headers: Record<string, string> = { ...(opts.headers ?? {}) };
  if (opts.token) headers.Authorization = `Bearer ${opts.token}`;
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await app.request(path, {
    method: opts.method ?? 'GET',
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  return { status: res.status, headers: res.headers, data };
}

test('Brainbow backend production hardening, security & Phase 2.5 suite', async (t) => {
  const createdUsers: Array<{ userId: string; token: string }> = [];
  const testPackKey = `test-pack-${randomUUID().slice(0, 8)}`;

  t.after(async () => {
    for (const u of createdUsers) {
      await jsonReq('/v1/me', { method: 'DELETE', token: u.token }).catch(() => {});
    }
    await pool.query(`DELETE FROM content_packs WHERE pack_key = $1`, [testPackKey]).catch(() => {});
    await closePool();
  });

  await t.test('1. Production env validator & cryptographic OAuth guard reject unsafe configs', async () => {
    const prevNodeEnv = process.env.NODE_ENV;
    const prevJwt = process.env.JWT_SECRET;
    const prevBypass = process.env.ALLOW_DEV_AUTH_LINK;

    try {
      process.env.NODE_ENV = 'production';
      process.env.JWT_SECRET = 'short-weak-secret';
      assert.throws(() => validateStartupEnv(), /JWT_SECRET/);

      process.env.JWT_SECRET = 'a'.repeat(48);
      process.env.ALLOW_DEV_AUTH_LINK = 'true';
      assert.throws(() => validateStartupEnv(), /ALLOW_DEV_AUTH_LINK/);

      delete process.env.ALLOW_DEV_AUTH_LINK;
      const ok = validateStartupEnv();
      assert.ok(Array.isArray(ok.warnings));

      // Missing identityToken in production must fail closed
      const missingToken = await verifyProviderAssertion({
        provider: 'apple',
        providerSub: 'apple-sub-123',
      });
      assert.equal(missingToken.ok, false);

      // Forged JWT must fail cryptographic JWKS verification
      const forged = await verifyProviderAssertion({
        provider: 'apple',
        identityToken: 'eyJhbGciOiJSUzI1NiJ9.eyJzdWIiOiJmb3JnZWQifQ.invalid',
      });
      assert.equal(forged.ok, false);
    } finally {
      if (prevNodeEnv === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = prevNodeEnv;
      if (prevJwt === undefined) delete process.env.JWT_SECRET;
      else process.env.JWT_SECRET = prevJwt;
      if (prevBypass === undefined) delete process.env.ALLOW_DEV_AUTH_LINK;
      else process.env.ALLOW_DEV_AUTH_LINK = prevBypass;
    }
  });

  await t.test('2. Security headers, body size guard (413) & legal HTML pages', async () => {
    const h = await jsonReq('/health', { headers: { 'X-Request-Id': 'req-test-123' } });
    assert.equal(h.status, 200);
    assert.equal(h.data.ok, true);
    assert.equal(h.data.version, '1.2.0');
    assert.equal(h.headers.get('X-Request-Id'), 'req-test-123');
    assert.equal(h.headers.get('X-Content-Type-Options'), 'nosniff');
    assert.equal(h.headers.get('X-Frame-Options'), 'DENY');
    assert.equal(h.headers.get('Referrer-Policy'), 'no-referrer');

    // Oversized body header rejected with 413
    const bigRes = await app.request('/v1/auth/anonymous', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': String(300 * 1024),
      },
      body: '{}',
    });
    assert.equal(bigRes.status, 413);

    // Legal compliance HTML pages
    for (const legalPath of ['/legal/privacy', '/legal/terms', '/legal/account-deletion']) {
      const res = await app.request(legalPath);
      assert.equal(res.status, 200);
      assert.match(res.headers.get('content-type') || '', /text\/html/);
      const html = await res.text();
      assert.match(html, /Brainbow/);
    }
  });

  await t.test('3. Returning sign-in (/v1/auth/signin) & token refresh (/v1/auth/refresh)', async () => {
    const sub = `apple-signin-${randomUUID()}`;

    // First sign-in creates account
    const first = await jsonReq('/v1/auth/signin', {
      method: 'POST',
      headers: { 'X-Brainbow-Platform': 'ios', 'X-Brainbow-Version': '1.2.0' },
      body: {
        provider: 'apple',
        providerSub: sub,
        email: 'returning@brainbow.test',
        displayName: 'Returner',
        countryFlag: '🇵🇭',
      },
    });
    assert.equal(first.status, 201);
    assert.equal(first.data.isNewUser, true);
    assert.ok(first.data.token);
    createdUsers.push({ userId: first.data.userId, token: first.data.token });

    // Second sign-in from Android finds existing account & logs 'login'
    const second = await jsonReq('/v1/auth/signin', {
      method: 'POST',
      headers: { 'X-Brainbow-Platform': 'android', 'X-Brainbow-Version': '1.2.0' },
      body: { provider: 'apple', providerSub: sub },
    });
    assert.equal(second.status, 200);
    assert.equal(second.data.isNewUser, false);
    assert.equal(second.data.userId, first.data.userId);

    const evRes = await pool.query<{ event_type: string; platform: string }>(
      `SELECT event_type, platform FROM auth_events WHERE user_id = $1 ORDER BY created_at ASC`,
      [first.data.userId],
    );
    assert.ok(evRes.rows.some((r) => r.event_type === 'link_apple'));
    assert.ok(evRes.rows.some((r) => r.event_type === 'login' && r.platform === 'android'));

    // Token refresh works & rejects forged token
    const refreshed = await jsonReq('/v1/auth/refresh', {
      method: 'POST',
      token: second.data.token,
    });
    assert.equal(refreshed.status, 200);
    assert.equal(refreshed.data.userId, first.data.userId);
    assert.equal(refreshed.data.provider, 'apple');
    assert.ok(refreshed.data.token);

    const badAuth = await jsonReq('/v1/auth/refresh', {
      method: 'POST',
      token: 'not-a-valid-jwt',
    });
    assert.equal(badAuth.status, 401);
  });

  await t.test('4. RevenueCat TEST ping, gold & Plus refunds, and GET /v1/me/entitlements', async () => {
    const user = createdUsers[0]!;

    // RevenueCat dashboard TEST event
    const ping = await jsonReq('/v1/webhooks/revenuecat', {
      method: 'POST',
      headers: { Authorization: `Bearer ${WEBHOOK_SECRET}` },
      body: { event: { type: 'TEST', id: `test-${randomUUID()}` } },
    });
    assert.equal(ping.status, 200);
    assert.equal(ping.data.test, true);

    // Buy 150 gold pack
    const goldTx = `tx-gold-${randomUUID()}`;
    const buyGold = await jsonReq('/v1/webhooks/revenuecat', {
      method: 'POST',
      headers: { Authorization: `Bearer ${WEBHOOK_SECRET}` },
      body: {
        event: {
          type: 'NON_RENEWING_PURCHASE',
          app_user_id: user.userId,
          product_id: 'brainbow_gold_150',
          transaction_id: goldTx,
          store: 'APP_STORE',
        },
      },
    });
    assert.equal(buyGold.status, 200);
    assert.equal(buyGold.data.goldCredited, 150);
    assert.equal(buyGold.data.balanceAfter, 170);

    // Refund that gold pack -> balance returns cleanly to 20
    const refundGold = await jsonReq('/v1/webhooks/revenuecat', {
      method: 'POST',
      headers: { Authorization: `Bearer ${WEBHOOK_SECRET}` },
      body: {
        event: {
          type: 'CANCELLATION',
          cancel_reason: 'CUSTOMER_SUPPORT',
          app_user_id: user.userId,
          product_id: 'brainbow_gold_150',
          transaction_id: goldTx,
          store: 'APP_STORE',
        },
      },
    });
    assert.equal(refundGold.status, 200);
    assert.equal(refundGold.data.refunded, true);
    assert.equal(refundGold.data.goldRefunded, 150);
    assert.equal(refundGold.data.balanceAfter, 20);

    // Duplicate refund is idempotent (no double deduction)
    const refundDup = await jsonReq('/v1/webhooks/revenuecat', {
      method: 'POST',
      headers: { Authorization: `Bearer ${WEBHOOK_SECRET}` },
      body: {
        event: {
          type: 'CANCELLATION',
          cancel_reason: 'CUSTOMER_SUPPORT',
          app_user_id: user.userId,
          product_id: 'brainbow_gold_150',
          transaction_id: goldTx,
          store: 'APP_STORE',
        },
      },
    });
    assert.equal(refundDup.status, 200);
    assert.equal(refundDup.data.duplicate, true);
    assert.equal(refundDup.data.balanceAfter, 20);

    // Activate Plus, verify /v1/me/entitlements, then refund Plus
    const plusTx = `tx-plus-${randomUUID()}`;
    const buyPlus = await jsonReq('/v1/webhooks/revenuecat', {
      method: 'POST',
      headers: { Authorization: `Bearer ${WEBHOOK_SECRET}` },
      body: {
        event: {
          type: 'INITIAL_PURCHASE',
          app_user_id: user.userId,
          product_id: 'brainbow_plus_monthly',
          transaction_id: plusTx,
          store: 'PLAY_STORE',
          expiration_at_ms: Date.now() + 30 * 86_400_000,
        },
      },
    });
    assert.equal(buyPlus.status, 200);
    assert.equal(buyPlus.data.isPlus, true);

    const ent1 = await jsonReq('/v1/me/entitlements', { token: user.token });
    assert.equal(ent1.status, 200);
    assert.equal(ent1.data.isPlus, true);
    assert.equal(ent1.data.plusPlan, 'monthly');
    assert.equal(ent1.data.coins, 20);
    assert.equal(ent1.data.streakFreezes, 2);

    const refundPlus = await jsonReq('/v1/webhooks/revenuecat', {
      method: 'POST',
      headers: { Authorization: `Bearer ${WEBHOOK_SECRET}` },
      body: {
        event: {
          type: 'REFUND',
          app_user_id: user.userId,
          product_id: 'brainbow_plus_monthly',
          transaction_id: plusTx,
          store: 'PLAY_STORE',
        },
      },
    });
    assert.equal(refundPlus.status, 200);
    assert.equal(refundPlus.data.isPlus, false);
    assert.equal(refundPlus.data.status, 'refunded');

    const ent2 = await jsonReq('/v1/me/entitlements', { token: user.token });
    assert.equal(ent2.status, 200);
    assert.equal(ent2.data.isPlus, false);
  });

  await t.test('5. Remote config, ETag content packs & Admin users/revenue/grant tools', async () => {
    const user = createdUsers[0]!;

    // Publish remote content pack via admin
    const pub1 = await jsonReq(`/v1/admin/content/${testPackKey}`, {
      method: 'PUT',
      headers: { 'X-Admin-Key': ADMIN_KEY },
      body: { payload: { items: ['alpha', 'beta'] } },
    });
    assert.equal(pub1.status, 200);
    assert.equal(pub1.data.version, 1);

    // Public /v1/config includes pack version & canonical feature flags
    const cfg = await jsonReq('/v1/config');
    assert.equal(cfg.status, 200);
    assert.equal(cfg.data.features.freeArchiveDays, 7);
    assert.equal(cfg.data.features.totalGames, 22);
    assert.equal(cfg.data.contentPacks[testPackKey].version, 1);

    // Fetch content pack + verify ETag 304
    const getPack = await jsonReq(`/v1/content/${testPackKey}`);
    assert.equal(getPack.status, 200);
    const etag = getPack.headers.get('ETag');
    assert.equal(etag, `"${testPackKey}-v1"`);

    const cachedRes = await app.request(`/v1/content/${testPackKey}`, {
      headers: { 'If-None-Match': etag! },
    });
    assert.equal(cachedRes.status, 304);

    // Admin user search
    const searchRes = await jsonReq(`/v1/admin/users?search=${encodeURIComponent(user.userId)}`, {
      headers: { 'X-Admin-Key': ADMIN_KEY },
    });
    assert.equal(searchRes.status, 200);
    assert.equal(searchRes.data.count, 1);
    assert.equal(searchRes.data.users[0].displayName, 'Returner');

    // Admin support grant (+50 gold, +1 freeze, +30 days promo Plus)
    const grantRes = await jsonReq(`/v1/admin/users/${user.userId}/grant`, {
      method: 'POST',
      headers: { 'X-Admin-Key': ADMIN_KEY },
      body: { gold: 50, streakFreezes: 1, plusDays: 30, note: 'Test support comp' },
    });
    assert.equal(grantRes.status, 200);
    assert.equal(grantRes.data.coins, 70);
    assert.equal(grantRes.data.streakFreezes, 3);
    assert.ok(grantRes.data.plusExpiresAt);

    // Admin revenue report lists transactions
    const revRes = await jsonReq('/v1/admin/revenue', {
      headers: { 'X-Admin-Key': ADMIN_KEY },
    });
    assert.equal(revRes.status, 200);
    assert.ok(revRes.data.breakdown.length >= 1);
    assert.ok(revRes.data.recentTransactions.length >= 1);
  });

  await t.test('6. Traffic-spike hardening: streamed 413 body limit, leaderboard country guard & ETag 304', async () => {
    // Oversized body WITHOUT Content-Length header (chunked/streamed bypass) must still return 413
    const oversizedPayload = JSON.stringify({ displayName: 'x'.repeat(270 * 1024) });
    const streamedBig = await app.request('/v1/auth/anonymous', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: oversizedPayload,
    });
    assert.equal(streamedBig.status, 413);
    const bigBody = (await streamedBig.json()) as { error?: string };
    assert.equal(bigBody.error, 'payload_too_large');

    // Spoofing leftmost X-Forwarded-For must NOT reset rate-limit bucket for the same rightmost client IP
    const fixedRightIp = `203.0.113.${Math.floor(Math.random() * 200) + 10}`;
    const r1 = await app.request('/v1/config', {
      headers: { 'X-Forwarded-For': `198.51.100.1, ${fixedRightIp}` },
    });
    assert.equal(r1.status, 200);
    const rem1 = Number(r1.headers.get('X-RateLimit-Remaining'));
    const r2 = await app.request('/v1/config', {
      headers: { 'X-Forwarded-For': `198.51.100.2, ${fixedRightIp}` },
    });
    assert.equal(r2.status, 200);
    const rem2 = Number(r2.headers.get('X-RateLimit-Remaining'));
    assert.equal(rem2, rem1 - 1);

    // /v1/config ETag + 304 Not Modified
    const cfgEtag = r1.headers.get('ETag');
    assert.ok(cfgEtag, 'Expected ETag on /v1/config');
    const cfg304 = await app.request('/v1/config', {
      headers: { 'If-None-Match': cfgEtag! },
    });
    assert.equal(cfg304.status, 304);

    // /v1/dictionary/learned ETag + 304 Not Modified
    const learnedRes = await app.request('/v1/dictionary/learned');
    assert.equal(learnedRes.status, 200);
    const learnedEtag = learnedRes.headers.get('ETag');
    assert.ok(learnedEtag, 'Expected ETag on /v1/dictionary/learned');
    const learned304 = await app.request('/v1/dictionary/learned', {
      headers: { 'If-None-Match': learnedEtag! },
    });
    assert.equal(learned304.status, 304);

    // Invalid country filter rejected before touching leaderboard cache
    const badCountry = await jsonReq('/v1/leaderboard?scope=country&country=evil_cache_polluter');
    assert.equal(badCountry.status, 400);
    assert.equal(badCountry.data.error, 'validation_error');

    // Public vs personalized Cache-Control headers on /v1/leaderboard
    const pubLb = await jsonReq('/v1/leaderboard?scope=global&limit=10');
    assert.equal(pubLb.status, 200);
    assert.equal(
      pubLb.headers.get('Cache-Control'),
      'public, max-age=15, stale-while-revalidate=30',
    );
    const privLb = await jsonReq('/v1/leaderboard?scope=global&limit=10', {
      token: createdUsers[0]!.token,
    });
    assert.equal(privLb.status, 200);
    assert.equal(privLb.headers.get('Cache-Control'), 'private, max-age=10');
  });
});

import 'dotenv/config';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import test from 'node:test';
import { SignJWT, exportJWK, generateKeyPair } from 'jose';
import { app } from '../src/app.js';
import { closePool, pool } from '../src/db/pool.js';
import { dayDiff } from '../src/shared/catalog.js';
import { setTestMailSender, type Mail } from '../src/shared/mailer.js';
import { sanitizeDisplayName } from '../src/shared/names.js';
import { SPEED_SECS, boardGameIds, maxScoreFor, minPlaySeconds } from '../src/shared/ranks.js';
import { recordError, scrub } from '../src/modules/telemetry.js';

const ADMIN_KEY = (process.env.ADMIN_API_KEY ||= 'launch-test-admin-key-00000000000');
const JS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../js');
const today = new Date().toISOString().slice(0, 10);
const users = new Set<string>();
let ipN = 0;

async function call<T = any>(
  url: string,
  o: { method?: string; token?: string; body?: unknown; headers?: Record<string, string> } = {},
): Promise<{ status: number; data: T }> {
  const res = await app.request(url, {
    method: o.method ?? (o.body === undefined ? 'GET' : 'POST'),
    headers: {
      'Content-Type': 'application/json',
      // a fresh address per request, so the rate limits don't get in the way (they have their own test)
      'X-Forwarded-For': `10.9.${ipN >> 8}.${ipN++ & 255}`,
      ...(o.token ? { Authorization: `Bearer ${o.token}` } : {}),
      ...o.headers,
    },
    body: o.body === undefined ? undefined : JSON.stringify(o.body),
  });
  return { status: res.status, data: (await res.json()) as T };
}
async function guest(displayName = 'Tester'): Promise<{ userId: string; token: string }> {
  const r = await call('/v1/auth/anonymous', { body: { displayName, countryFlag: '🇵🇭' } });
  assert.equal(r.status, 201);
  users.add(r.data.userId);
  return r.data;
}
async function emailUser(email: string, password: string) {
  const r = await call('/v1/auth/signup', { body: { email, password, displayName: 'Mailer' } });
  assert.equal(r.status, 201);
  users.add(r.data.userId);
  return r.data as { userId: string; token: string };
}
const admin = { 'X-Admin-Key': ADMIN_KEY };

test('Launch readiness: testers, password reset, sign-in linking, verified ranks, reports', async (t) => {
  t.after(async () => {
    setTestMailSender(null);
    for (const id of users) await pool.query(`DELETE FROM users WHERE id = $1`, [id]);
    await pool.query(`DELETE FROM app_errors WHERE message LIKE 'launch-test%'`);
    await closePool();
  });

  await t.test('demo purchases: refused for players, granted for testers, gone when the role ends', async () => {
    const prev = process.env.NODE_ENV;
    const u = await guest();
    try {
      process.env.NODE_ENV = 'production';
      const no = await call('/v1/me/tester/purchase', { token: u.token, body: { productId: 'brainbow_gold_700' } });
      assert.equal(no.status, 403);

      const flag = await call(`/v1/admin/users/${u.userId}/flags`, { headers: admin, body: { tester: true } });
      assert.deepEqual([flag.data.isTester, flag.data.rankHidden], [true, true]);

      const gold = await call('/v1/me/tester/purchase', { token: u.token, body: { productId: 'brainbow_gold_700' } });
      assert.equal(gold.data.coins, 720);
      const plus = await call('/v1/me/tester/purchase', { token: u.token, body: { productId: 'brainbow_plus_annual' } });
      assert.equal(plus.data.isPlus, true);
      const boot = await call('/v1/me/bootstrap', { token: u.token });
      assert.deepEqual([boot.data.isTester, boot.data.coins, boot.data.profile.isPlus, boot.data.profile.plusPlan], [true, 720, true, 'annual']);

      assert.equal((await call('/v1/me/tester/purchase', { token: u.token, body: { productId: 'nope' } })).status, 400);
      await call(`/v1/admin/users/${u.userId}/flags`, { headers: admin, body: { tester: false } });
      const after = await call('/v1/me/bootstrap', { token: u.token });
      assert.deepEqual([after.data.isTester, after.data.profile.isPlus, after.data.profile.rankHidden], [false, false, false]);
    } finally {
      if (prev === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = prev;
    }
    assert.equal((await call(`/v1/admin/users/${u.userId}/flags`, { body: { tester: true } })).status, 401);
  });

  await t.test('password reset: code by email, wrong codes, old sessions end, limits', async () => {
    const mails: Mail[] = [];
    setTestMailSender((m) => mails.push(m));
    const email = `reset-${randomUUID()}@brainbow.test`;
    const u = await emailUser(email, 'old-password-1');
    // the session must be older than the reset, and token times are whole seconds
    await new Promise((r) => setTimeout(r, 1100));

    const unknown = await call('/v1/auth/password/forgot', { body: { email: `nobody-${randomUUID()}@brainbow.test` } });
    const known = await call('/v1/auth/password/forgot', { body: { email: email.toUpperCase() } });
    assert.deepEqual([unknown.status, unknown.data], [known.status, known.data]);
    assert.equal(mails.length, 1);
    assert.equal(mails[0]!.to, email);
    const code = /\b(\d{6})\b/.exec(mails[0]!.text)![1]!;
    const stored = await pool.query(`SELECT code_hash FROM password_resets WHERE user_id = $1`, [u.userId]);
    assert.ok(!stored.rows[0].code_hash.includes(code));

    const wrong = code === '000000' ? '000001' : '000000';
    assert.equal((await call('/v1/auth/password/reset', { body: { email, code: wrong, password: 'new-password-1' } })).status, 400);
    assert.equal((await call('/v1/auth/password/reset', { body: { email, code, password: 'short' } })).status, 400);
    const ok = await call('/v1/auth/password/reset', { body: { email, code, password: 'new-password-1' } });
    assert.equal(ok.status, 200);
    assert.equal(ok.data.userId, u.userId);
    assert.equal((await call('/v1/auth/password/reset', { body: { email, code, password: 'again-password' } })).status, 400);

    assert.equal((await call('/v1/me/bootstrap', { token: u.token })).status, 401);
    assert.equal((await call('/v1/me/bootstrap', { token: ok.data.token })).status, 200);
    assert.equal((await call('/v1/auth/login', { body: { email, password: 'old-password-1' } })).status, 401);
    assert.equal((await call('/v1/auth/login', { body: { email, password: 'new-password-1' } })).status, 200);

    // five wrong tries kill a code, and only three codes go out in an hour
    for (let i = 0; i < 5; i++) await call('/v1/auth/password/forgot', { body: { email } });
    assert.equal(mails.length, 3);
    const last = /\b(\d{6})\b/.exec(mails[2]!.text)![1]!;
    for (let i = 0; i < 5; i++) {
      await call('/v1/auth/password/reset', { body: { email, code: last === '000000' ? '000001' : '000000', password: 'x-password-x' } });
    }
    assert.equal((await call('/v1/auth/password/reset', { body: { email, code: last, password: 'x-password-x' } })).status, 400);
    setTestMailSender(null);
  });

  await t.test('Google / Apple: guest keeps progress, same email joins one account, returning player switches back', async () => {
    const g = await guest('Player');
    const email = `social-${randomUUID()}@brainbow.test`;
    const gSub = `g-${randomUUID()}`;
    const link = await call('/v1/auth/link', { token: g.token, body: { provider: 'google', providerSub: gSub, email, displayName: 'Ana' } });
    assert.equal(link.status, 200);
    assert.deepEqual([link.data.userId, link.data.switched, link.data.displayName, link.data.email], [g.userId, false, 'Ana', email]);

    // Apple with the same address is the same person; both ways in keep working
    const aSub = `a-${randomUUID()}`;
    const apple = await call('/v1/auth/signin', { body: { provider: 'apple', providerSub: aSub, email } });
    assert.deepEqual([apple.data.userId, apple.data.isNewUser], [g.userId, false]);
    const again = await call('/v1/auth/signin', { body: { provider: 'google', providerSub: gSub } });
    assert.deepEqual([again.data.userId, again.data.displayName], [g.userId, 'Ana']);

    // a new phone starts as a guest, then signs in
    const other = await guest('Player');
    const back = await call('/v1/auth/link', { token: other.token, body: { provider: 'google', providerSub: gSub, email } });
    assert.deepEqual([back.data.userId, back.data.switched], [g.userId, true]);
    assert.equal((await call('/v1/me/bootstrap', { token: other.token })).status, 401);
  });

  await t.test('an unproven email sign-up cannot keep a way into the real owner’s account', async () => {
    const email = `owner-${randomUUID()}@brainbow.test`;
    const squatter = await emailUser(email, 'squatter-pass');
    await new Promise((r) => setTimeout(r, 1100));
    const owner = await call('/v1/auth/signin', { body: { provider: 'google', providerSub: `g-${randomUUID()}`, email } });
    assert.equal(owner.data.userId, squatter.userId);
    assert.equal((await call('/v1/auth/login', { body: { email, password: 'squatter-pass' } })).status, 401);
    assert.equal((await call('/v1/me/bootstrap', { token: squatter.token })).status, 401);
    assert.equal((await call('/v1/me/bootstrap', { token: owner.data.token })).status, 200);
  });

  await t.test('in production an email in the request body is ignored', async () => {
    const prev = process.env.NODE_ENV;
    try {
      process.env.NODE_ENV = 'production';
      const r = await call('/v1/auth/signin', { body: { provider: 'google', providerSub: 'x', email: 'someone@brainbow.test' } });
      assert.equal(r.status, 401);
      const cfg = await call('/v1/config');
      assert.equal(typeof cfg.data.auth.passwordReset, 'boolean');
    } finally {
      if (prev === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = prev;
    }
  });

  await t.test('real Google and Apple tokens: signature, app id and verified email are all checked', async () => {
    const prev = { env: process.env.NODE_ENV, g: process.env.GOOGLE_CLIENT_IDS, a: process.env.APPLE_SERVICE_ID, fetch: globalThis.fetch };
    const { publicKey, privateKey } = await generateKeyPair('RS256');
    const stranger = await generateKeyPair('RS256');
    const jwk = { ...(await exportJWK(publicKey)), kid: 'k1', alg: 'RS256', use: 'sig' };
    globalThis.fetch = (async (url: any, init: any) =>
      /appleid\.apple\.com\/auth\/keys|googleapis\.com\/oauth2/.test(String(url))
        ? new Response(JSON.stringify({ keys: [jwk] }), { headers: { 'Content-Type': 'application/json' } })
        : prev.fetch(url, init)) as typeof fetch;
    const sign = (iss: string, aud: string, claims: Record<string, unknown>, key = privateKey) =>
      new SignJWT(claims).setProtectedHeader({ alg: 'RS256', kid: 'k1' }).setIssuer(iss).setAudience(aud).setIssuedAt().setExpirationTime('5m').sign(key);
    const signIn = (provider: string, identityToken: string) => call('/v1/auth/signin', { body: { provider, identityToken, displayName: 'Ana' } });
    try {
      process.env.NODE_ENV = 'production';
      process.env.GOOGLE_CLIENT_IDS = 'web-client.apps.googleusercontent.com';
      process.env.APPLE_SERVICE_ID = 'com.brainbow.web';
      const G = 'https://accounts.google.com';
      const A = 'https://appleid.apple.com';
      const email = `real-${randomUUID()}@brainbow.test`;
      const sub = randomUUID();

      const g = await signIn('google', await sign(G, 'web-client.apps.googleusercontent.com', { sub, email, email_verified: true }));
      assert.equal(g.status, 201);
      users.add(g.data.userId);
      assert.deepEqual([g.data.email, g.data.displayName], [email, 'Ana']);
      const a = await signIn('apple', await sign(A, 'com.brainbow.web', { sub: `a-${sub}`, email, email_verified: 'true' }));
      assert.deepEqual([a.status, a.data.userId], [200, g.data.userId]);

      const unverified = await signIn('google', await sign(G, 'web-client.apps.googleusercontent.com', { sub: `u-${sub}`, email, email_verified: false }));
      users.add(unverified.data.userId);
      assert.notEqual(unverified.data.userId, g.data.userId);
      assert.equal(unverified.data.email, null);

      assert.equal((await signIn('google', await sign(G, 'another-app', { sub }))).status, 401);
      assert.equal((await signIn('google', await sign(A, 'web-client.apps.googleusercontent.com', { sub }))).status, 401);
      assert.equal((await signIn('google', await sign(G, 'web-client.apps.googleusercontent.com', { sub }, stranger.privateKey))).status, 401);
    } finally {
      globalThis.fetch = prev.fetch;
      for (const [k, v] of [['NODE_ENV', prev.env], ['GOOGLE_CLIENT_IDS', prev.g], ['APPLE_SERVICE_ID', prev.a]] as const) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
    }
  });

  await t.test('Ranks: only plays the server saw start and that took long enough', async () => {
    const u = await guest('Ranker');
    const [g1, g2, g3] = [...boardGameIds(today)].filter((id) => SPEED_SECS[id]) as [string, string, string];
    const offBoard = Object.keys(SPEED_SECS).find((id) => !boardGameIds(today).has(id))!;
    const start = async (gameId: string, agoSec: number) => {
      const playId = randomUUID();
      const r = await call('/v1/play/start', { token: u.token, body: { playId, gameId, playDate: today } });
      assert.equal(r.status, 200);
      await pool.query(`UPDATE play_starts SET started_at = now() - make_interval(secs => $2) WHERE id = $1`, [playId, agoSec]);
      return playId;
    };
    const finish = async (gameId: string, score: number, durationSec: number, playId?: string) => {
      const r = await call('/v1/sync/events', {
        token: u.token,
        body: { events: [{ type: 'run_completed', idempotencyKey: randomUUID(), gameId, playDate: today, score, durationSec, playId }] },
      });
      assert.equal(r.data.rejected.length, 0);
      return { ...r.data.processed[0].result, state: r.data.state } as any;
    };
    const slow = (id: string) => SPEED_SECS[id]![dayDiff(today, id)]! * 4;

    // made up or offline: the player keeps the points, Ranks don't
    const fake = await finish(g1, 100, 60);
    assert.deepEqual([fake.pointsDelta, fake.ranked, fake.rankDelta], [100, false, 0]);
    assert.deepEqual([fake.state.profile.totalPoints, fake.state.profile.rankPoints], [100, 0]);
    assert.equal((await call('/v1/leaderboard', { token: u.token })).data.me.rank, null);

    // finished the instant it was opened
    assert.equal((await finish(g2, 100, 60, await start(g2, 0))).ranked, false);
    // a perfect speed score for a slow play is cut to what that time can earn
    const s1 = await start(g1, slow(g1));
    const real = await finish(g1, 100, Math.floor(slow(g1)), s1);
    assert.deepEqual([real.ranked, real.rankDelta], [true, 70]);
    // a start works once
    assert.equal((await finish(g1, 100, Math.floor(slow(g1)), s1)).ranked, false);
    // someone else's start, or one for another game, is worthless
    assert.equal((await finish(g3, 80, 60, await start(g2, 400))).ranked, false);
    // a game that is not on today's board
    assert.equal((await finish(offBoard, 70, Math.floor(slow(offBoard)), await start(offBoard, slow(offBoard)))).ranked, false);
    // opening everything at once does not let the clocks run side by side
    const a = await start(g3, 400);
    await pool.query(`UPDATE play_starts SET started_at = (SELECT started_at FROM play_starts WHERE id = $1) + INTERVAL '0.2 seconds' WHERE id = $2`, [a, await start(g2, 0)]);
    assert.equal((await finish(g3, 70, 60, a)).ranked, false);

    const lb = await call('/v1/leaderboard', { token: u.token });
    assert.equal(lb.data.me.totalPoints, 70);
    assert.ok(lb.data.me.rank >= 1);
    const wk = await call('/v1/leaderboard?scope=weekly', { token: u.token });
    assert.equal(wk.data.me.totalPoints, 70);

    await call(`/v1/admin/users/${u.userId}/flags`, { headers: admin, body: { rankHidden: true } });
    for (const scope of ['global', 'weekly', 'country']) {
      const r = await call(`/v1/leaderboard?scope=${scope}`, { token: u.token });
      assert.equal(r.data.me.rank, null, scope);
      assert.ok(!r.data.rows.some((x: any) => x.userId === u.userId), scope);
    }
    assert.equal((await call('/v1/play/start', { token: u.token, body: { playId: randomUUID(), gameId: g1, playDate: '2099-01-01' } })).status, 400);
  });

  await t.test('the server and the app agree on the daily board and the speed table', () => {
    const src = (f: string) => readFileSync(path.join(JS, f), 'utf8');
    const ctx: any = vm.createContext({ console });
    const daily = src('views/daily.js');
    const cut = (s: string, a: string, b: string) => s.slice(s.indexOf(a), s.indexOf(b, s.indexOf(a)));
    const data = src('data.js');
    vm.runInContext(
      cut(data, 'const SPECTRUM', '/* each puzzle') + cut(data, 'const GAMES', 'const ABGS') +
        'const LOBBY=[]; const dayDone=()=>({});' + cut(daily, 'const BOARD_MAX', 'const RAINBOW') +
        cut(src('game.js'), 'const SPEED_SECS', 'const gPts') +
        ';this.board=d=>dayBoard(d).map(g=>g.id);this.speed=SPEED_SECS;',
      ctx,
    );
    for (let i = 0; i < 120; i++) {
      const d = new Date(Date.UTC(2026, 11, 1) + i * 864e5).toISOString().slice(0, 10);
      assert.deepEqual([...boardGameIds(d)].sort(), [...ctx.board(d)].sort(), d);
    }
    assert.equal(JSON.stringify(ctx.speed), JSON.stringify(SPEED_SECS));
    assert.equal(maxScoreFor('rotate', 0, 5), 100);
    assert.equal(maxScoreFor('rotate', 0, 3 * SPEED_SECS.rotate![0]! + 1), 70, 'no speed points after three times the full-speed time');
    assert.ok(minPlaySeconds('trail', 2) >= 5);
  });

  await t.test('player names are checked everywhere they can be set', async () => {
    for (const bad of ['Fuck you', 'f.u.c.k', 'SH1T', 'x\u0000', '   ', 'way too long for a name']) {
      if (bad === 'x\u0000') assert.equal(sanitizeDisplayName(bad), 'x');
      else assert.equal(sanitizeDisplayName(bad), null, bad);
    }
    for (const ok of ['Micho', 'José', 'Grace', 'Player', '小明', 'Ana_99']) assert.equal(sanitizeDisplayName(ok), ok);
    const g = await guest('sh1t');
    assert.equal((await call('/v1/auth/me', { token: g.token })).data.displayName, 'Player');
    const s = await call('/v1/auth/signup', { body: { email: `n-${randomUUID()}@brainbow.test`, password: 'password-1', displayName: 'Fuck' } });
    assert.equal(s.status, 400);
  });

  await t.test('player set-up: the chosen name reaches Ranks, gender stays private', async () => {
    const u = await emailUser(`p-${randomUUID()}@brainbow.test`, 'password-1');
    const save = (ev: object) =>
      call('/v1/sync/events', { token: u.token, body: { events: [{ id: randomUUID(), type: 'profile_updated', ...ev }] } });
    assert.equal((await call('/v1/me/bootstrap', { token: u.token })).data.profile.gender, null);

    const name = `Ana ${randomUUID().slice(0, 8)}`;
    const ok = await save({ displayName: name, gender: 'female', countryFlag: '🇵🇭' });
    assert.deepEqual([ok.data.rejected.length, ok.data.state.profile.displayName, ok.data.state.profile.gender], [0, name, 'female']);

    // a refused name or an unknown gender changes nothing, and a later save without gender keeps it
    assert.equal((await save({ displayName: 'sh1t', gender: 'male' })).data.rejected[0].reason, 'invalid_display_name');
    assert.equal((await save({ gender: 'robot' })).data.rejected.length, 1);
    const later = await save({ countryFlag: '🇯🇵' });
    assert.deepEqual([later.data.state.profile.displayName, later.data.state.profile.gender], [name, 'female']);

    await pool.query(`UPDATE profiles SET rank_points = 900000000, total_solved = 1 WHERE user_id = $1`, [u.userId]);
    const board = await call('/v1/leaderboard?scope=country&country=🇯🇵&limit=100');
    const row = board.data.rows.find((r: any) => r.userId === u.userId);
    assert.equal(row.displayName, name);
    assert.ok(!JSON.stringify(board.data).includes('gender'));
  });

  await t.test('crash reports and counts: scrubbed, grouped, shown to the admin only', async () => {
    const token = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.abc';
    assert.equal(scrub(`a@b.co ${token} https://x.y/z?key=1#h postgres://u:p@h/db`, 200), '<email> <token> https://x.y/z <database>');
    const report = { errors: [{ message: 'launch-test boom 1 for me@home.com', stack: 'Error\n at f (https://x/js/a.js?v=1:2:3)', place: 'daily' }], events: [{ name: 'app_open' }, { name: 'made_up' }] };
    assert.equal((await call('/v1/telemetry', { body: report })).status, 200);
    report.errors[0]!.message = 'launch-test boom 2 for me@home.com';
    await call('/v1/telemetry', { body: report });
    await recordError({ source: 'api', message: 'launch-test server' });
    assert.equal((await call('/v1/admin/health')).status, 401);
    const h = await call('/v1/admin/health', { headers: admin });
    const mine = h.data.errors.filter((e: any) => e.message.startsWith('launch-test'));
    assert.deepEqual(mine.map((e: any) => [e.source, e.count]).sort(), [['api', 1], ['web', 2]]);
    assert.ok(!JSON.stringify(mine).includes('home.com'));
    assert.equal(h.data.days.length, 14);
    assert.ok(h.data.days[0].opens >= 2);
    assert.equal(h.data.games.length, 23);
    const ev = await pool.query(`SELECT 1 FROM usage_daily WHERE event = 'made_up'`);
    assert.equal(ev.rowCount, 0);
    await call(`/v1/admin/errors/${mine[0].fingerprint}/resolve`, { headers: admin, body: {} });
    const h2 = await call('/v1/admin/health', { headers: admin });
    assert.equal(h2.data.errors.filter((e: any) => e.message.startsWith('launch-test')).length, 1);
  });

  await t.test('guessing is slowed down', async () => {
    const headers = { 'X-Forwarded-For': '10.200.0.1' };
    let last = 0;
    for (let i = 0; i < 13; i++) {
      last = (await call('/v1/auth/login', { headers, body: { email: 'a@brainbow.test', password: 'x' } })).status;
    }
    assert.equal(last, 429);
  });

  await t.test('legal pages never show the dead address', async () => {
    const prev = process.env.SUPPORT_EMAIL;
    try {
      for (const v of ['', 'support@brainbow.app', 'help@brainbow.test']) {
        process.env.SUPPORT_EMAIL = v;
        for (const p of ['privacy', 'terms', 'account-deletion']) {
          const html = await (await app.request(`/legal/${p}`)).text();
          assert.ok(!html.includes('support@brainbow.app'));
          assert.equal(html.includes('mailto:help@brainbow.test'), v === 'help@brainbow.test', `${p} ${v}`);
          assert.ok(!/undefined|null/.test(html));
        }
      }
    } finally {
      if (prev === undefined) delete process.env.SUPPORT_EMAIL;
      else process.env.SUPPORT_EMAIL = prev;
    }
  });
});

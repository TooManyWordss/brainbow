import { randomUUID, timingSafeEqual } from 'node:crypto';
import { Hono, type Context, type MiddlewareHandler } from 'hono';
import { z } from 'zod';
import { pool, withTransaction } from '../db/pool.js';
import { ensureMonthlyPlusFreezeRefill } from './bootstrap.js';

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function verifyAdminKey(
  provided: string | undefined,
): 'ok' | 'unconfigured' | 'unauthorized' {
  const expected = process.env.ADMIN_API_KEY?.trim();
  if (!expected) return 'unconfigured';
  if (!provided) return 'unauthorized';

  const a = Buffer.from(provided.trim(), 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return 'unauthorized';
  return timingSafeEqual(a, b) ? 'ok' : 'unauthorized';
}

export const requireAdminKey: MiddlewareHandler = async (c, next) => {
  const authState = verifyAdminKey(c.req.header('X-Admin-Key'));
  if (authState === 'unconfigured') {
    return c.json(
      { error: 'admin_not_configured', message: 'ADMIN_API_KEY is not configured' },
      503,
    );
  }
  if (authState === 'unauthorized') {
    return c.json(
      { error: 'unauthorized', message: 'Invalid or missing X-Admin-Key' },
      401,
    );
  }
  await next();
};

const adminGrantSchema = z
  .object({
    gold: z.number().int().min(1).max(100_000).optional(),
    plusDays: z.number().int().min(1).max(3660).optional(),
    plusPlan: z.enum(['monthly', 'annual']).optional(),
    streakFreezes: z.number().int().min(1).max(50).optional(),
    note: z.string().trim().min(1).max(200),
  })
  .refine(
    (v) => v.gold != null || v.plusDays != null || v.streakFreezes != null,
    { message: 'Provide at least one of gold, plusDays, or streakFreezes' },
  );

const adminFlagsSchema = z
  .object({ tester: z.boolean().optional(), rankHidden: z.boolean().optional() })
  .refine((v) => v.tester != null || v.rankHidden != null);

const SIGNUP_EVENT_TYPES_SQL = `('register_email', 'register_anon', 'link_email', 'link_apple', 'link_google')`;

function renderAdminDashboardHtml(): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Brainbow Admin · Live Monitoring</title>
<style>
  :root {
    color-scheme: light dark;
    --bg: #F6F4EE;
    --surface: #FFFFFF;
    --surface-2: #FAF8F3;
    --ink: #18162B;
    --ink-2: #3F3C54;
    --mut: #6A667E;
    --line: #E5E0D5;
    --line-strong: #D4CEC0;
    --accent: #3A6FF7;
    --accent-soft: rgba(58, 111, 247, 0.11);
    --green: #169B62;
    --green-soft: rgba(22, 155, 98, 0.12);
    --amber: #C97A00;
    --amber-soft: rgba(245, 158, 11, 0.14);
    --purple: #7C3AED;
    --purple-soft: rgba(124, 58, 237, 0.12);
    --pink: #DB2777;
    --pink-soft: rgba(219, 39, 119, 0.12);
    --red: #DC2626;
    --red-soft: rgba(220, 38, 38, 0.12);
    --teal: #0D9488;
    --teal-soft: rgba(13, 148, 136, 0.12);
    --shadow: 0 1px 2px rgba(24, 22, 43, 0.05), 0 8px 24px rgba(24, 22, 43, 0.04);
    --radius: 16px;
  }
  @media (prefers-color-scheme: dark) {
    :root {
      --bg: #100F17;
      --surface: #181623;
      --surface-2: #1F1D2D;
      --ink: #F4F2FA;
      --ink-2: #D4D0E5;
      --mut: #9B96B2;
      --line: #2B283A;
      --line-strong: #3A364F;
      --accent: #6893FF;
      --accent-soft: rgba(104, 147, 255, 0.16);
      --green: #34D399;
      --green-soft: rgba(52, 211, 153, 0.16);
      --amber: #FBBF24;
      --amber-soft: rgba(251, 191, 36, 0.16);
      --purple: #A78BFA;
      --purple-soft: rgba(167, 139, 250, 0.16);
      --pink: #F472B6;
      --pink-soft: rgba(244, 114, 182, 0.16);
      --red: #F87171;
      --red-soft: rgba(248, 113, 113, 0.16);
      --teal: #2DD4BF;
      --teal-soft: rgba(45, 212, 191, 0.16);
      --shadow: 0 1px 2px rgba(0, 0, 0, 0.25), 0 10px 28px rgba(0, 0, 0, 0.24);
    }
  }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; }
  body {
    font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    background: var(--bg);
    color: var(--ink);
    line-height: 1.45;
    min-height: 100vh;
    -webkit-font-smoothing: antialiased;
  }
  .rainbow-bar {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    height: 3px;
    background: linear-gradient(90deg, #FF4D6D 0%, #FF8E3C 20%, #FFD166 40%, #2EC4B6 60%, #3A86FF 80%, #8338EC 100%);
    z-index: 100;
  }
  .hidden { display: none !important; }
  .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
  .num { font-variant-numeric: tabular-nums; }

  /* Auth Gate */
  .gate-wrap {
    min-height: 100vh;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 24px 16px;
  }
  .gate-card {
    width: 100%;
    max-width: 420px;
    background: var(--surface);
    border: 1px solid var(--line);
    border-radius: 22px;
    box-shadow: var(--shadow);
    padding: 32px 28px;
  }
  .brand-row {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-bottom: 18px;
  }
  .brand-mark {
    width: 38px;
    height: 38px;
    border-radius: 12px;
    background: linear-gradient(135deg, #FF4D6D 0%, #FF8E3C 28%, #FFD166 52%, #2EC4B6 76%, #3A86FF 100%);
    display: grid;
    place-items: center;
    color: #FFFFFF;
    font-weight: 800;
    font-size: 18px;
    letter-spacing: -0.04em;
    flex-shrink: 0;
    box-shadow: 0 4px 14px rgba(58, 134, 255, 0.25);
  }
  .brand-title { font-size: 19px; font-weight: 800; letter-spacing: -0.025em; margin: 0; }
  .brand-sub { font-size: 13px; color: var(--mut); margin: 2px 0 0; }
  .gate-desc { font-size: 14px; color: var(--mut); margin: 0 0 20px; }
  .field-label { display: block; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: var(--mut); margin-bottom: 6px; }
  .input-row { display: flex; gap: 8px; }
  .input {
    width: 100%;
    height: 42px;
    padding: 0 13px;
    border-radius: 11px;
    border: 1px solid var(--line-strong);
    background: var(--surface-2);
    color: var(--ink);
    font-size: 14px;
    outline: none;
    transition: border-color 0.15s, box-shadow 0.15s;
  }
  .input:focus {
    border-color: var(--accent);
    box-shadow: 0 0 0 3px var(--accent-soft);
  }
  .btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 7px;
    height: 38px;
    padding: 0 14px;
    border-radius: 10px;
    border: 1px solid var(--line-strong);
    background: var(--surface);
    color: var(--ink);
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
    transition: background 0.15s, border-color 0.15s, transform 0.08s;
    white-space: nowrap;
  }
  .btn:hover { background: var(--surface-2); border-color: var(--mut); }
  .btn:active { transform: translateY(1px); }
  .btn:disabled { opacity: 0.55; cursor: not-allowed; }
  .btn-primary {
    background: var(--ink);
    color: var(--bg);
    border-color: transparent;
    height: 42px;
    width: 100%;
    margin-top: 14px;
    font-size: 14px;
    font-weight: 700;
  }
  .btn-primary:hover { opacity: 0.92; background: var(--ink); border-color: transparent; }
  .btn-danger { color: var(--red); border-color: var(--line); }
  .btn-danger:hover { background: var(--red-soft); border-color: var(--red); }
  .btn-active { background: var(--green-soft); border-color: var(--green); color: var(--green); }
  .btn-icon { width: 42px; height: 42px; padding: 0; flex-shrink: 0; }
  .err-banner {
    margin-top: 12px;
    padding: 10px 12px;
    border-radius: 10px;
    background: var(--red-soft);
    color: var(--red);
    font-size: 13px;
    font-weight: 600;
  }
  .gate-note {
    margin-top: 16px;
    font-size: 12px;
    color: var(--mut);
    text-align: center;
  }

  /* Dashboard Shell */
  .shell {
    max-width: 1380px;
    margin: 0 auto;
    padding: 20px 20px 56px;
  }
  .topbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    flex-wrap: wrap;
    padding: 8px 0 22px;
    border-bottom: 1px solid var(--line);
    margin-bottom: 22px;
  }
  .topbar-left { display: flex; align-items: center; gap: 12px; }
  .live-chip {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 11px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    padding: 3px 9px;
    border-radius: 999px;
    background: var(--green-soft);
    color: var(--green);
  }
  .pulse-dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: currentColor;
  }
  .pulse-dot.on { animation: pulse 1.8s ease-in-out infinite; }
  @keyframes pulse {
    0%, 100% { opacity: 1; transform: scale(1); }
    50% { opacity: 0.35; transform: scale(0.8); }
  }
  .topbar-right { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .updated-label { font-size: 12px; color: var(--mut); margin-right: 4px; }

  /* KPI Grid */
  .kpi-grid {
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr));
    gap: 12px;
    margin-bottom: 20px;
  }
  @media (max-width: 1180px) { .kpi-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
  @media (max-width: 640px) { .kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
  .kpi-card {
    background: var(--surface);
    border: 1px solid var(--line);
    border-radius: var(--radius);
    padding: 16px 18px;
    box-shadow: var(--shadow);
    position: relative;
    overflow: hidden;
  }
  .kpi-label {
    font-size: 11px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--mut);
    margin-bottom: 8px;
  }
  .kpi-val {
    font-size: 26px;
    font-weight: 800;
    letter-spacing: -0.03em;
    color: var(--ink);
    line-height: 1.1;
  }
  .kpi-val-sm { font-size: 21px; }
  .kpi-sub {
    margin-top: 7px;
    font-size: 12px;
    color: var(--mut);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  /* Panels */
  .panel {
    background: var(--surface);
    border: 1px solid var(--line);
    border-radius: var(--radius);
    box-shadow: var(--shadow);
    margin-bottom: 20px;
    overflow: hidden;
  }
  .panel-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
    padding: 16px 20px;
    border-bottom: 1px solid var(--line);
    background: var(--surface-2);
  }
  .panel-title-wrap { display: flex; align-items: center; gap: 10px; }
  .panel-title { font-size: 15px; font-weight: 800; letter-spacing: -0.015em; margin: 0; }
  .count-pill {
    font-size: 11px;
    font-weight: 700;
    padding: 2px 8px;
    border-radius: 999px;
    background: var(--line);
    color: var(--ink-2);
  }

  /* Filter Pills */
  .pills { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
  .pill {
    height: 30px;
    padding: 0 12px;
    border-radius: 999px;
    border: 1px solid var(--line-strong);
    background: var(--surface);
    color: var(--ink-2);
    font-size: 12px;
    font-weight: 700;
    cursor: pointer;
    transition: all 0.15s;
  }
  .pill:hover { border-color: var(--ink); color: var(--ink); }
  .pill.active {
    background: var(--ink);
    color: var(--bg);
    border-color: var(--ink);
  }

  /* Search box */
  .search-input {
    width: 290px;
    max-width: 100%;
    height: 36px;
    padding: 0 12px;
    border-radius: 10px;
    border: 1px solid var(--line-strong);
    background: var(--surface);
    color: var(--ink);
    font-size: 13px;
    outline: none;
  }
  .search-input:focus {
    border-color: var(--accent);
    box-shadow: 0 0 0 3px var(--accent-soft);
  }

  /* Tables & Feed */
  .table-wrap { overflow-x: auto; }
  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 13px;
  }
  th {
    text-align: left;
    font-size: 11px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--mut);
    padding: 11px 16px;
    border-bottom: 1px solid var(--line);
    white-space: nowrap;
  }
  td {
    padding: 11px 16px;
    border-bottom: 1px solid var(--line);
    vertical-align: middle;
  }
  tr:last-child td { border-bottom: none; }
  tbody tr:hover { background: var(--surface-2); }
  .align-right { text-align: right; }

  .feed-scroll { max-height: 420px; overflow-y: auto; }
  .player-cell { display: flex; align-items: center; gap: 8px; min-width: 150px; }
  .flag { font-size: 17px; line-height: 1; }
  .player-name { font-weight: 700; color: var(--ink); }
  .sub-text { font-size: 11px; color: var(--mut); }
  .email-cell { color: var(--ink-2); max-width: 240px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

  /* Badges */
  .badge {
    display: inline-flex;
    align-items: center;
    padding: 3px 8px;
    border-radius: 7px;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.01em;
    white-space: nowrap;
  }
  .b-email { background: var(--accent-soft); color: var(--accent); }
  .b-signup { background: var(--green-soft); color: var(--green); }
  .b-login { background: var(--purple-soft); color: var(--purple); }
  .b-guest { background: var(--amber-soft); color: var(--amber); }
  .b-apple { background: var(--line); color: var(--ink); }
  .b-google { background: var(--pink-soft); color: var(--pink); }
  .b-danger { background: var(--red-soft); color: var(--red); }
  .b-platform { background: var(--teal-soft); color: var(--teal); text-transform: uppercase; font-size: 10px; letter-spacing: 0.05em; }
  .b-plus { background: linear-gradient(90deg, rgba(255,77,109,0.16), rgba(58,134,255,0.16)); color: var(--accent); margin-left: 6px; font-size: 10px; }

  .tag { font-size: 11px; font-weight: 700; padding: 2px 7px; border-radius: 6px; margin-left: 6px; background: var(--line); color: var(--ink-2); }
  .row-acts { display: flex; gap: 6px; justify-content: flex-end; }
  .acts-col { position: sticky; right: 0; background: var(--surface); }
  .acts-col .row-acts { flex-direction: column; align-items: stretch; }
  .acts-col .pill { white-space: nowrap; }
  .day-cell { white-space: nowrap; }
  .health-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(420px, 1fr)); gap: 0 20px; align-items: start; }
  @media (max-width: 640px) { .health-grid { grid-template-columns: minmax(0, 1fr); } }
  .err-msg { font-weight: 600; overflow-wrap: anywhere; }
  .err-stack { margin: 6px 0 0; font-size: 11px; color: var(--mut); white-space: pre-wrap; overflow-wrap: anywhere; max-height: 180px; overflow-y: auto; }
  .panel-note { padding: 12px 20px; margin: 0; font-size: 13px; color: var(--mut); border-bottom: 1px solid var(--line); }
  .time-rel { font-weight: 600; color: var(--ink); white-space: nowrap; }
  .time-abs { font-size: 11px; color: var(--mut); white-space: nowrap; }
  .empty-state { padding: 36px 20px; text-align: center; color: var(--mut); font-size: 14px; }
  .status-banner {
    margin-bottom: 16px;
    padding: 11px 14px;
    border-radius: 12px;
    background: var(--red-soft);
    color: var(--red);
    font-size: 13px;
    font-weight: 600;
  }
</style>
</head>
<body>
<div class="rainbow-bar"></div>

<!-- Key Gate -->
<div id="gate" class="gate-wrap">
  <form id="gate-form" class="gate-card" autocomplete="off">
    <div class="brand-row">
      <div class="brand-mark">B</div>
      <div>
        <h1 class="brand-title">Brainbow Admin</h1>
        <div class="brand-sub">Live Monitoring Dashboard</div>
      </div>
    </div>
    <p class="gate-desc">Enter your <span class="mono">X-Admin-Key</span> to inspect live sign-ups, logins, and player activity.</p>
    <label class="field-label" for="key-input">Admin API Key</label>
    <div class="input-row">
      <input id="key-input" class="input mono" type="password" placeholder="Paste X-Admin-Key" required autocomplete="off" spellcheck="false">
      <button id="toggle-vis" class="btn btn-icon" type="button" title="Show/hide key">👁</button>
    </div>
    <button id="unlock-btn" class="btn btn-primary" type="submit">Unlock Dashboard</button>
    <div id="gate-err" class="err-banner hidden"></div>
    <div class="gate-note">Stored only in this browser tab&#39;s <span class="mono">sessionStorage</span>.</div>
  </form>
</div>

<!-- Dashboard -->
<div id="dash" class="shell hidden">
  <header class="topbar">
    <div class="topbar-left">
      <div class="brand-mark">B</div>
      <div>
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
          <h1 class="brand-title">Brainbow Admin</h1>
          <span class="live-chip"><span id="live-dot" class="pulse-dot on"></span>Live Monitoring</span>
        </div>
        <div id="sub-meta" class="brand-sub">Sign-ups, sign-ins, and active player telemetry</div>
      </div>
    </div>
    <div class="topbar-right">
      <span id="updated-at" class="updated-label num">Not synced</span>
      <button id="auto-btn" class="btn btn-active" type="button" title="Toggle 15s auto-refresh">
        <span id="auto-dot" class="pulse-dot on"></span>
        <span id="auto-label">Auto 15s: ON</span>
      </button>
      <button id="refresh-btn" class="btn" type="button">↻ Refresh</button>
      <button id="lock-btn" class="btn btn-danger" type="button">Lock / Sign out</button>
    </div>
  </header>

  <div id="dash-err" class="status-banner hidden"></div>

  <!-- KPI Strip -->
  <section class="kpi-grid" aria-label="Key Performance Indicators">
    <div class="kpi-card">
      <div class="kpi-label">Total Users</div>
      <div id="kpi-total-users" class="kpi-val num">—</div>
      <div id="kpi-total-sub" class="kpi-sub">Loading…</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Email Sign-Ups</div>
      <div id="kpi-email-users" class="kpi-val num">—</div>
      <div id="kpi-providers-sub" class="kpi-sub">Apple / Google</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Guest Players</div>
      <div id="kpi-guest-users" class="kpi-val num">—</div>
      <div id="kpi-guest-sub" class="kpi-sub">Anonymous accounts</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Sign-Ups Today</div>
      <div id="kpi-signups-today" class="kpi-val num">—</div>
      <div id="kpi-signups-sub" class="kpi-sub">UTC today</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Logins Today</div>
      <div id="kpi-logins-today" class="kpi-val num">—</div>
      <div id="kpi-logins-sub" class="kpi-sub">UTC today</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">DAU / WAU / MAU</div>
      <div id="kpi-active-ratio" class="kpi-val kpi-val-sm num">—</div>
      <div id="kpi-active-sub" class="kpi-sub">Active players</div>
    </div>
  </section>

  <!-- Live Auth Feed -->
  <section class="panel" aria-label="Live Sign-Up and Sign-In Feed">
    <div class="panel-head">
      <div class="panel-title-wrap">
        <h2 class="panel-title">Live Sign-Up &amp; Sign-In Feed</h2>
        <span id="feed-count" class="count-pill num">0</span>
      </div>
      <div class="pills" role="group" aria-label="Filter auth events">
        <button class="pill active" data-filter="all" type="button">All</button>
        <button class="pill" data-filter="signup" type="button">Sign-Ups</button>
        <button class="pill" data-filter="login" type="button">Sign-Ins</button>
      </div>
    </div>
    <div class="table-wrap feed-scroll">
      <table>
        <thead>
          <tr>
            <th>Event</th>
            <th>Player</th>
            <th>Email</th>
            <th>Platform</th>
            <th>Time</th>
          </tr>
        </thead>
        <tbody id="feed-body">
          <tr><td colspan="5" class="empty-state">Loading auth events…</td></tr>
        </tbody>
      </table>
    </div>
  </section>

  <!-- Searchable Users Table -->
  <section class="panel" aria-label="Searchable Users">
    <div class="panel-head">
      <div class="panel-title-wrap">
        <h2 class="panel-title">Players Directory</h2>
        <span id="users-count" class="count-pill num">0</span>
      </div>
      <input id="user-search" class="search-input" type="search" placeholder="Search name, email, or UUID…" autocomplete="off" spellcheck="false">
    </div>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Player</th>
            <th>Email</th>
            <th>Auth</th>
            <th class="align-right">Mind</th>
            <th class="align-right" title="Points that count for Ranks / the player's own total">Rank / total pts</th>
            <th class="align-right">Solves</th>
            <th class="align-right">Streak</th>
            <th>Created</th>
            <th>Last Sign-In</th>
            <th class="align-right acts-col">Actions</th>
          </tr>
        </thead>
        <tbody id="users-body">
          <tr><td colspan="10" class="empty-state">Loading players…</td></tr>
        </tbody>
      </table>
    </div>
  </section>

  <!-- Health & usage -->
  <section class="panel" aria-label="Crash reports">
    <div class="panel-head">
      <div class="panel-title-wrap">
        <h2 class="panel-title">Crash Reports</h2>
        <span id="err-count" class="count-pill num">0</span>
      </div>
    </div>
    <div class="table-wrap feed-scroll">
      <table>
        <thead><tr><th>Problem</th><th>Where</th><th class="align-right">Times</th><th>Last seen</th><th></th></tr></thead>
        <tbody id="err-body"><tr><td colspan="5" class="empty-state">Loading…</td></tr></tbody>
      </table>
    </div>
  </section>

  <div class="health-grid">
    <section class="panel" aria-label="Daily usage">
      <div class="panel-head"><h2 class="panel-title">Usage by Day (UTC)</h2></div>
      <p id="funnel-note" class="panel-note"></p>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Day</th><th class="align-right">App opens</th><th class="align-right">Players</th><th class="align-right">New</th><th class="align-right">Started</th><th class="align-right">Finished</th><th class="align-right">Shares</th></tr></thead>
          <tbody id="days-body"></tbody>
        </table>
      </div>
    </section>
    <section class="panel" aria-label="Usage by game">
      <div class="panel-head"><h2 class="panel-title">Games, Last 14 Days</h2></div>
      <div class="table-wrap feed-scroll" style="max-height:640px">
        <table>
          <thead><tr><th>Game</th><th class="align-right">Started</th><th class="align-right">Finished</th><th class="align-right">Avg score</th><th class="align-right">Avg time</th></tr></thead>
          <tbody id="games-body"></tbody>
        </table>
      </div>
    </section>
  </div>

  <!-- Daily Puzzles & Calibration Panel -->
  <section class="panel">
    <div class="panel-head">
      <div class="panel-title-wrap">
        <h2 class="panel-title">Daily Puzzles (Next 14 Days)</h2>
        <span id="daily-count" class="count-pill num">0</span>
      </div>
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
        <div id="daily-date-pills" class="pills"></div>
        <button id="daily-gen-btn" class="btn" type="button" style="height:30px;padding:0 12px;font-size:12px">⚡ Generate 14 Days</button>
      </div>
    </div>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Game</th>
            <th>Level</th>
            <th>Status</th>
            <th class="align-right">Quality</th>
            <th class="align-right">Par</th>
            <th>Calibration / Flags</th>
            <th class="align-right">Actions</th>
          </tr>
        </thead>
        <tbody id="daily-body">
          <tr><td colspan="7" class="empty-state">Loading daily puzzles…</td></tr>
        </tbody>
      </table>
    </div>
  </section>
</div>

<script>
(function () {
  const STORAGE_KEY = 'brainbow_admin_key';
  const REFRESH_MS = 15000;

  let adminKey = '';
  let eventFilter = 'all';
  let searchQuery = '';
  let dailyDays = [];
  let selectedDailyDate = '';
  let autoRefresh = true;
  let refreshTimer = null;
  let searchTimer = null;
  let isFetching = false;

  const $ = (id) => document.getElementById(id);

  function esc(v) {
    if (v === null || v === undefined) return '';
    return String(v)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function fmtNum(n) {
    const num = Number(n ?? 0);
    return Number.isFinite(num) ? num.toLocaleString() : '0';
  }

  function fmtRelative(iso) {
    if (!iso) return 'Never';
    const ts = Date.parse(iso);
    if (!Number.isFinite(ts)) return '—';
    const diffSec = Math.round((Date.now() - ts) / 1000);
    if (diffSec < 10) return 'just now';
    if (diffSec < 60) return diffSec + 's ago';
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return diffMin + 'm ago';
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return diffHr + 'h ago';
    const diffDay = Math.floor(diffHr / 24);
    if (diffDay < 30) return diffDay + 'd ago';
    return Math.floor(diffDay / 30) + 'mo ago';
  }

  function fmtExact(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso);
    return d.toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  }

  function eventBadgeClass(type) {
    switch (type) {
      case 'register_email':
      case 'link_email':
        return 'b-signup';
      case 'login':
        return 'b-login';
      case 'register_anon':
        return 'b-guest';
      case 'link_apple':
        return 'b-apple';
      case 'link_google':
        return 'b-google';
      case 'delete_account':
        return 'b-danger';
      default:
        return 'b-email';
    }
  }

  function providerBadge(provider) {
    const p = String(provider || 'anonymous').toLowerCase();
    if (p === 'email') return '<span class="badge b-email">email</span>';
    if (p === 'apple') return '<span class="badge b-apple">apple</span>';
    if (p === 'google') return '<span class="badge b-google">google</span>';
    if (p === 'anonymous') return '<span class="badge b-guest">guest</span>';
    return '<span class="badge b-email">' + esc(p) + '</span>';
  }

  async function apiGet(path) {
    const res = await fetch(path, {
      headers: { 'X-Admin-Key': adminKey },
      cache: 'no-store',
    });
    const text = await res.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch (_) {}
    if (!res.ok) {
      const msg = (data && data.message) || ('HTTP ' + res.status);
      const err = new Error(msg);
      err.status = res.status;
      throw err;
    }
    return data;
  }

  function showGateError(msg) {
    const el = $('gate-err');
    if (!msg) {
      el.classList.add('hidden');
      el.textContent = '';
    } else {
      el.textContent = msg;
      el.classList.remove('hidden');
    }
  }

  function showDashError(msg) {
    const el = $('dash-err');
    if (!msg) {
      el.classList.add('hidden');
      el.textContent = '';
    } else {
      el.textContent = msg;
      el.classList.remove('hidden');
    }
  }

  function renderOverview(data) {
    const t = data.totals || {};
    const a = data.activity || {};

    $('kpi-total-users').textContent = fmtNum(t.users);
    $('kpi-total-sub').textContent =
      fmtNum(t.linkedUsers) + ' linked · ' + fmtNum(t.plusActive) + ' Plus';

    $('kpi-email-users').textContent = fmtNum(t.emailUsers);
    $('kpi-providers-sub').textContent =
      'Apple ' + fmtNum(t.appleUsers) + ' · Google ' + fmtNum(t.googleUsers);

    $('kpi-guest-users').textContent = fmtNum(t.guestUsers);
    const guestPct = t.users ? Math.round(((t.guestUsers || 0) / t.users) * 100) : 0;
    $('kpi-guest-sub').textContent = guestPct + '% of active users';

    $('kpi-signups-today').textContent = fmtNum(a.signupsToday);
    $('kpi-signups-sub').textContent =
      fmtNum(a.newToday) + ' new users today · ' + fmtNum(a.new7d) + ' in 7d';

    $('kpi-logins-today').textContent = fmtNum(a.loginsToday);
    $('kpi-logins-sub').textContent =
      fmtNum(t.totalRuns) + ' total runs · ' + fmtNum(t.totalPoints) + ' pts';

    $('kpi-active-ratio').textContent =
      fmtNum(a.dau) + ' / ' + fmtNum(a.wau) + ' / ' + fmtNum(a.mau);
    $('kpi-active-sub').textContent = '1d / 7d / 30d active';
  }

  function renderAuthEvents(data) {
    const events = (data && data.events) || [];
    $('feed-count').textContent = fmtNum(events.length);
    const tbody = $('feed-body');
    if (!events.length) {
      tbody.innerHTML = '<tr><td colspan="5" class="empty-state">No auth events match this filter yet.</td></tr>';
      return;
    }

    tbody.innerHTML = events.map((ev) => {
      const flag = ev.countryFlag ? esc(ev.countryFlag) : '🌍';
      const name = ev.displayName ? esc(ev.displayName) : '<span class="sub-text mono">' + esc(String(ev.userId || '').slice(0, 8)) + '…</span>';
      const email = ev.email ? esc(ev.email) : '<span class="sub-text">—</span>';
      const ver = ev.appVersion ? ' <span class="sub-text mono">v' + esc(ev.appVersion) + '</span>' : '';
      const rel = esc(fmtRelative(ev.createdAt));
      const exact = esc(fmtExact(ev.createdAt));
      return (
        '<tr>' +
          '<td><span class="badge ' + eventBadgeClass(ev.eventType) + '">' + esc(ev.eventType) + '</span></td>' +
          '<td><div class="player-cell">' +
            '<span class="flag">' + flag + '</span>' +
            '<div>' +
              '<div class="player-name">' + name + '</div>' +
              '<div class="sub-text mono" title="' + esc(ev.userId) + '">' + esc(String(ev.userId || '').slice(0, 8)) + '</div>' +
            '</div>' +
          '</div></td>' +
          '<td class="email-cell" title="' + esc(ev.email || '') + '">' + email + '</td>' +
          '<td><span class="badge b-platform">' + esc(ev.platform || 'web') + '</span>' + ver + '</td>' +
          '<td title="' + esc(ev.createdAt || '') + '">' +
            '<div class="time-rel num">' + rel + '</div>' +
            '<div class="time-abs num">' + exact + '</div>' +
          '</td>' +
        '</tr>'
      );
    }).join('');
  }

  function renderUsers(data) {
    const users = (data && data.users) || [];
    $('users-count').textContent = fmtNum(users.length);
    const tbody = $('users-body');
    if (!users.length) {
      tbody.innerHTML = '<tr><td colspan="10" class="empty-state">No players found.</td></tr>';
      return;
    }

    tbody.innerHTML = users.map((u) => {
      const flag = u.countryFlag ? esc(u.countryFlag) : '🌍';
      const plusTag = u.isPlus ? '<span class="badge b-plus">PLUS</span>' : '';
      const email = u.email ? esc(u.email) : '<span class="sub-text">—</span>';
      const createdRel = esc(fmtRelative(u.createdAt));
      const createdExact = esc(fmtExact(u.createdAt));
      const loginRel = u.lastLoginAt ? esc(fmtRelative(u.lastLoginAt)) : '<span class="sub-text">Never</span>';
      const loginExact = u.lastLoginAt ? esc(fmtExact(u.lastLoginAt)) : (u.lastSeenAt ? 'Seen ' + esc(fmtRelative(u.lastSeenAt)) : '—');
      return (
        '<tr>' +
          '<td><div class="player-cell">' +
            '<span class="flag">' + flag + '</span>' +
            '<div>' +
              '<div class="player-name">' + esc(u.displayName || 'Player') + plusTag +
                (u.isTester ? '<span class="tag">Tester</span>' : '') +
                (u.rankHidden && !u.isTester ? '<span class="tag">Hidden from Ranks</span>' : '') + '</div>' +
              '<div class="sub-text mono" title="' + esc(u.userId) + '">' + esc(String(u.userId || '').slice(0, 8)) + ' · ' + esc(u.platform || 'web') + '</div>' +
            '</div>' +
          '</div></td>' +
          '<td class="email-cell" title="' + esc(u.email || '') + '">' + email + '</td>' +
          '<td>' + providerBadge(u.authProvider) + '</td>' +
          '<td class="align-right num"><strong>' + fmtNum(u.mindScore) + '</strong></td>' +
          '<td class="align-right num">' + fmtNum(u.rankPoints) + ' / ' + fmtNum(u.totalPoints) + '</td>' +
          '<td class="align-right num">' + fmtNum(u.totalSolved) + '</td>' +
          '<td class="align-right num">' + fmtNum(u.streakCurrent) + '🔥</td>' +
          '<td title="' + esc(u.createdAt || '') + '">' +
            '<div class="time-rel num">' + createdRel + '</div>' +
            '<div class="time-abs num">' + createdExact + '</div>' +
          '</td>' +
          '<td title="' + esc(u.lastLoginAt || u.lastSeenAt || '') + '">' +
            '<div class="time-rel num">' + loginRel + '</div>' +
            '<div class="time-abs num">' + loginExact + '</div>' +
          '</td>' +
          '<td class="acts-col"><div class="row-acts">' +
            '<button type="button" class="pill" data-uact="tester" data-uid="' + esc(u.userId) + '" data-on="' + (u.isTester ? '1' : '0') + '" data-name="' + esc(u.displayName || 'Player') + '">' + (u.isTester ? 'Remove tester' : 'Make tester') + '</button>' +
            (u.isTester ? '' : '<button type="button" class="pill" data-uact="hide" data-uid="' + esc(u.userId) + '" data-on="' + (u.rankHidden ? '1' : '0') + '" data-name="' + esc(u.displayName || 'Player') + '">' + (u.rankHidden ? 'Show on Ranks' : 'Hide from Ranks') + '</button>') +
          '</div></td>' +
        '</tr>'
      );
    }).join('');
  }

  function renderHealth(h) {
    const errs = (h && h.errors) || [];
    $('err-count').textContent = fmtNum(errs.length);
    $('err-body').innerHTML = errs.length ? errs.map((e) =>
      '<tr><td><div class="err-msg">' + esc(e.message) + '</div>' +
        (e.stack ? '<details><summary class="sub-text">Details</summary><pre class="err-stack mono">' + esc(e.stack) + '</pre></details>' : '') + '</td>' +
      '<td><span class="badge b-platform">' + esc(e.source === 'api' ? 'server' : e.platform) + '</span> <span class="sub-text mono">' + esc(e.place) + (e.app_version ? ' v' + esc(e.app_version) : '') + '</span></td>' +
      '<td class="align-right num">' + fmtNum(e.count) + '</td>' +
      '<td><div class="time-rel num">' + esc(fmtRelative(e.last_seen)) + '</div><div class="time-abs num">first ' + esc(fmtRelative(e.first_seen)) + '</div></td>' +
      '<td class="align-right"><button type="button" class="pill" data-resolve="' + esc(e.fingerprint) + '">Fixed</button></td></tr>'
    ).join('') : '<tr><td colspan="5" class="empty-state">No open problems.</td></tr>';
    const n = (h && h.newPlayers) || {};
    const pct = (a, b) => b ? Math.round((a / b) * 100) + '%' : '—';
    $('funnel-note').textContent = n.joined
      ? 'Of ' + fmtNum(n.joined) + ' players who joined 2 to 15 days ago: ' + pct(n.played, n.joined) + ' finished a puzzle, ' + pct(n.backNextDay, n.joined) + ' came back the next day, ' + pct(n.signedUp, n.joined) + ' made an account.'
      : 'Nobody joined 2 to 15 days ago yet, so there is no comeback rate to show.';
    $('days-body').innerHTML = ((h && h.days) || []).map((d) =>
      '<tr><td class="num day-cell">' + esc(d.day) + '</td>' + [d.opens, d.players, d.newPlayers, d.starts, d.finishes, d.shares].map((v) => '<td class="align-right num">' + fmtNum(v) + '</td>').join('') + '</tr>').join('');
    $('games-body').innerHTML = ((h && h.games) || []).map((g) =>
      '<tr><td>' + esc(g.gameId) + '</td><td class="align-right num">' + fmtNum(g.starts) + '</td><td class="align-right num">' + fmtNum(g.finishes) + '</td>' +
      '<td class="align-right num">' + (g.avgScore == null ? '—' : fmtNum(g.avgScore)) + '</td><td class="align-right num">' + (g.avgSec == null ? '—' : fmtNum(g.avgSec) + 's') + '</td></tr>').join('');
  }

  const DIFF_NAMES = ['Easy', 'Medium', 'Hard', 'Super Hard', 'Omega'];

  function renderDaily(data) {
    dailyDays = Array.isArray(data && data.days) ? data.days : [];
    const total = Number((data && data.totalPuzzles) || 0);
    const cntEl = $('daily-count');
    if (cntEl) cntEl.textContent = fmtNum(total);
    const pillsEl = $('daily-date-pills');
    const bodyEl = $('daily-body');
    if (!pillsEl || !bodyEl) return;

    if (!dailyDays.length) {
      pillsEl.innerHTML = '';
      bodyEl.innerHTML = '<tr><td colspan="7" class="empty-state">No scheduled puzzles yet. Click "Generate 14 Days" to populate.</td></tr>';
      return;
    }

    if (!selectedDailyDate || !dailyDays.some(d => d.date === selectedDailyDate)) {
      selectedDailyDate = dailyDays[0].date;
    }

    pillsEl.innerHTML = dailyDays.slice(0, 14).map(d =>
      '<button type="button" class="pill' + (d.date === selectedDailyDate ? ' active' : '') + '" data-ddate="' + esc(d.date) + '">' + esc(d.date.slice(5)) + '</button>'
    ).join('');

    const curDay = dailyDays.find(d => d.date === selectedDailyDate) || dailyDays[0];
    const rows = curDay.puzzles || [];
    bodyEl.innerHTML = rows.map(p => {
      const g = p.grade || {};
      const stColor = p.status === 'locked' ? 'var(--purple)' : p.status === 'live' ? 'var(--green)' : 'var(--amber)';
      const flagHtml = p.calibration && p.calibration.flagged
        ? '<span style="color:var(--red);font-weight:700">⚠ ' + esc(p.calibration.flagReason || 'Flagged') + '</span>'
        : (p.stats ? '<span class="sub-text num">' + fmtNum(p.stats.runs) + ' runs · ' + Math.round((p.stats.solveRate || 0) * 100) + '% · ' + (p.stats.medianSec || 0) + 's</span>' : '<span class="sub-text">Clean</span>');
      const lockLabel = p.status === 'locked' ? 'Unlock' : 'Lock';
      return (
        '<tr>' +
          '<td><strong>' + esc(p.gameName || p.gameId) + '</strong><div class="sub-text mono">' + esc(p.fingerprint || '').slice(0, 10) + '</div></td>' +
          '<td>' + esc(DIFF_NAMES[p.level] || ('Lv ' + p.level)) + '</td>' +
          '<td><span style="font-weight:700;color:' + stColor + '">' + esc(p.status) + '</span></td>' +
          '<td class="align-right num"><strong>' + (g.qualityScore != null ? Math.round(g.qualityScore) : '—') + '</strong>' + (g.unique === true ? ' ✓' : '') + '</td>' +
          '<td class="align-right num">' + (g.par != null ? esc(g.par) : '—') + '</td>' +
          '<td>' + flagHtml + '</td>' +
          '<td class="align-right" style="white-space:nowrap">' +
            '<button type="button" class="pill" data-dact="regen" data-date="' + esc(curDay.date) + '" data-game="' + esc(p.gameId) + '" data-status="' + esc(p.status) + '">Regen</button> ' +
            '<button type="button" class="pill" data-dact="lock" data-date="' + esc(curDay.date) + '" data-game="' + esc(p.gameId) + '" data-locked="' + (p.status === 'locked' ? '1' : '0') + '">' + lockLabel + '</button>' +
          '</td>' +
        '</tr>'
      );
    }).join('');
  }

  async function apiPost(path, body) {
    const res = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Key': adminKey },
      body: JSON.stringify(body || {}),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data.message || data.error || ('HTTP ' + res.status));
      err.status = res.status;
      throw err;
    }
    return data;
  }

  async function refreshDailyOnly() {
    if (!adminKey) return;
    try {
      const daily = await apiGet('/v1/admin/daily');
      renderDaily(daily);
    } catch (_) {}
  }

  async function refreshAll() {
    if (!adminKey || isFetching) return;
    isFetching = true;
    const btn = $('refresh-btn');
    btn.disabled = true;
    btn.textContent = 'Syncing…';
    try {
      const usersPath = searchQuery
        ? '/v1/admin/users?limit=100&search=' + encodeURIComponent(searchQuery)
        : '/v1/admin/users?limit=100';
      const eventsPath =
        eventFilter === 'all'
          ? '/v1/admin/auth-events?limit=100'
          : '/v1/admin/auth-events?type=' + encodeURIComponent(eventFilter) + '&limit=100';

      const [overview, users, events, daily, health] = await Promise.all([
        apiGet('/v1/admin/overview'),
        apiGet(usersPath),
        apiGet(eventsPath),
        apiGet('/v1/admin/daily').catch(() => ({ days: [], totalPuzzles: 0 })),
        apiGet('/v1/admin/health').catch(() => null),
      ]);

      renderOverview(overview);
      renderUsers(users);
      renderAuthEvents(events);
      renderDaily(daily);
      renderHealth(health);
      showDashError('');
      $('updated-at').textContent = 'Updated ' + new Date().toLocaleTimeString();
    } catch (err) {
      if (err && (err.status === 401 || err.status === 503)) {
        lockDashboard(err.message || 'Session expired or unauthorized');
        return;
      }
      showDashError('Failed to refresh monitoring data: ' + (err && err.message ? err.message : 'Network error'));
    } finally {
      isFetching = false;
      btn.disabled = false;
      btn.textContent = '↻ Refresh';
    }
  }

  async function refreshEventsOnly() {
    if (!adminKey) return;
    try {
      const eventsPath =
        eventFilter === 'all'
          ? '/v1/admin/auth-events?limit=100'
          : '/v1/admin/auth-events?type=' + encodeURIComponent(eventFilter) + '&limit=100';
      const events = await apiGet(eventsPath);
      renderAuthEvents(events);
      showDashError('');
    } catch (err) {
      if (err && (err.status === 401 || err.status === 503)) {
        lockDashboard(err.message || 'Unauthorized');
        return;
      }
      showDashError('Failed to load auth events: ' + (err && err.message ? err.message : 'Network error'));
    }
  }

  async function refreshUsersOnly() {
    if (!adminKey) return;
    try {
      const usersPath = searchQuery
        ? '/v1/admin/users?limit=100&search=' + encodeURIComponent(searchQuery)
        : '/v1/admin/users?limit=100';
      const users = await apiGet(usersPath);
      renderUsers(users);
      showDashError('');
    } catch (err) {
      if (err && (err.status === 401 || err.status === 503)) {
        lockDashboard(err.message || 'Unauthorized');
        return;
      }
      showDashError('Failed to search players: ' + (err && err.message ? err.message : 'Network error'));
    }
  }

  function startAutoRefresh() {
    stopAutoRefresh();
    if (autoRefresh && adminKey) {
      refreshTimer = setInterval(refreshAll, REFRESH_MS);
    }
    updateAutoUi();
  }

  function stopAutoRefresh() {
    if (refreshTimer) {
      clearInterval(refreshTimer);
      refreshTimer = null;
    }
  }

  function updateAutoUi() {
    const btn = $('auto-btn');
    const dot = $('auto-dot');
    const liveDot = $('live-dot');
    const label = $('auto-label');
    if (autoRefresh) {
      btn.classList.add('btn-active');
      dot.classList.add('on');
      liveDot.classList.add('on');
      label.textContent = 'Auto 15s: ON';
    } else {
      btn.classList.remove('btn-active');
      dot.classList.remove('on');
      liveDot.classList.remove('on');
      label.textContent = 'Auto 15s: OFF';
    }
  }

  function lockDashboard(reason) {
    stopAutoRefresh();
    adminKey = '';
    try { sessionStorage.removeItem(STORAGE_KEY); } catch (_) {}
    $('dash').classList.add('hidden');
    $('gate').classList.remove('hidden');
    $('key-input').value = '';
    $('feed-body').innerHTML = '';
    $('users-body').innerHTML = '';
    if ($('daily-body')) $('daily-body').innerHTML = '';
    showDashError('');
    showGateError(reason || '');
    $('key-input').focus();
  }

  async function tryUnlock(key) {
    const trimmed = String(key || '').trim();
    if (!trimmed) {
      showGateError('Please enter your X-Admin-Key.');
      return;
    }
    const unlockBtn = $('unlock-btn');
    unlockBtn.disabled = true;
    unlockBtn.textContent = 'Verifying…';
    showGateError('');
    adminKey = trimmed;

    try {
      const [overview, users, events, daily, health] = await Promise.all([
        apiGet('/v1/admin/overview'),
        apiGet('/v1/admin/users?limit=100'),
        apiGet('/v1/admin/auth-events?limit=100'),
        apiGet('/v1/admin/daily').catch(() => ({ days: [], totalPuzzles: 0 })),
        apiGet('/v1/admin/health').catch(() => null),
      ]);
      try { sessionStorage.setItem(STORAGE_KEY, trimmed); } catch (_) {}
      $('gate').classList.add('hidden');
      $('dash').classList.remove('hidden');
      renderOverview(overview);
      renderUsers(users);
      renderAuthEvents(events);
      renderDaily(daily);
      renderHealth(health);
      $('updated-at').textContent = 'Updated ' + new Date().toLocaleTimeString();
      startAutoRefresh();
    } catch (err) {
      adminKey = '';
      try { sessionStorage.removeItem(STORAGE_KEY); } catch (_) {}
      showGateError((err && err.message) || 'Invalid X-Admin-Key');
    } finally {
      unlockBtn.disabled = false;
      unlockBtn.textContent = 'Unlock Dashboard';
    }
  }

  $('gate-form').addEventListener('submit', (e) => {
    e.preventDefault();
    tryUnlock($('key-input').value);
  });

  $('toggle-vis').addEventListener('click', () => {
    const inp = $('key-input');
    inp.type = inp.type === 'password' ? 'text' : 'password';
  });

  $('refresh-btn').addEventListener('click', () => refreshAll());
  $('lock-btn').addEventListener('click', () => lockDashboard(''));

  $('auto-btn').addEventListener('click', () => {
    autoRefresh = !autoRefresh;
    startAutoRefresh();
  });

  document.querySelectorAll('.pill[data-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      eventFilter = btn.getAttribute('data-filter') || 'all';
      document.querySelectorAll('.pill[data-filter]').forEach((b) => {
        b.classList.toggle('active', b === btn);
      });
      refreshEventsOnly();
    });
  });

  $('user-search').addEventListener('input', (e) => {
    searchQuery = String(e.target.value || '').trim();
    if (searchTimer) clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      refreshUsersOnly();
    }, 240);
  });

  $('users-body').addEventListener('click', async (e) => {
    const btn = e.target && e.target.closest ? e.target.closest('[data-uact]') : null;
    if (!btn) return;
    const on = btn.getAttribute('data-on') === '1';
    const name = btn.getAttribute('data-name');
    const tester = btn.getAttribute('data-uact') === 'tester';
    const ask = tester
      ? (on ? 'Remove tester access from ' + name + '? Any demo Plus ends.' : 'Make ' + name + ' a tester? They get free demo purchases and are hidden from Ranks.')
      : (on ? 'Show ' + name + ' on Ranks again?' : 'Hide ' + name + ' from Ranks?');
    if (!window.confirm(ask)) return;
    btn.disabled = true;
    try {
      const body = tester ? { tester: !on } : { rankHidden: !on };
      await apiPost('/v1/admin/users/' + encodeURIComponent(btn.getAttribute('data-uid')) + '/flags', body);
      await refreshUsersOnly();
    } catch (err) {
      showDashError('Could not update the player: ' + ((err && err.message) || 'Unknown error'));
      btn.disabled = false;
    }
  });

  $('err-body').addEventListener('click', async (e) => {
    const btn = e.target && e.target.closest ? e.target.closest('[data-resolve]') : null;
    if (!btn) return;
    btn.disabled = true;
    try {
      await apiPost('/v1/admin/errors/' + encodeURIComponent(btn.getAttribute('data-resolve')) + '/resolve', {});
      renderHealth(await apiGet('/v1/admin/health'));
    } catch (err) {
      showDashError('Could not update: ' + ((err && err.message) || 'Unknown error'));
      btn.disabled = false;
    }
  });

  if ($('daily-date-pills')) {
    $('daily-date-pills').addEventListener('click', (e) => {
      const btn = e.target && e.target.closest ? e.target.closest('[data-ddate]') : null;
      if (!btn) return;
      selectedDailyDate = btn.getAttribute('data-ddate') || '';
      renderDaily({ days: dailyDays, totalPuzzles: Number(($('daily-count') && $('daily-count').textContent || '0').replace(/[^0-9]/g, '')) });
    });
  }

  if ($('daily-gen-btn')) {
    $('daily-gen-btn').addEventListener('click', async () => {
      const btn = $('daily-gen-btn');
      btn.disabled = true;
      const oldText = btn.textContent;
      btn.textContent = 'Generating…';
      try {
        await apiPost('/v1/admin/daily/generate', { daysAhead: 14 });
        await refreshDailyOnly();
        showDashError('');
      } catch (err) {
        showDashError('Daily generate failed: ' + ((err && err.message) || 'Unknown error'));
      } finally {
        btn.disabled = false;
        btn.textContent = oldText;
      }
    });
  }

  if ($('daily-body')) {
    $('daily-body').addEventListener('click', async (e) => {
      const btn = e.target && e.target.closest ? e.target.closest('[data-dact]') : null;
      if (!btn) return;
      const act = btn.getAttribute('data-dact');
      const d = btn.getAttribute('data-date');
      const g = btn.getAttribute('data-game');
      if (!act || !d || !g) return;
      btn.disabled = true;
      try {
        if (act === 'regen') {
          const st = btn.getAttribute('data-status') || 'draft';
          const force = st !== 'draft';
          if (force && !window.confirm('This puzzle is ' + st + '. Force regenerate ' + g + ' for ' + d + '?')) {
            return;
          }
          await apiPost('/v1/admin/daily/' + encodeURIComponent(d) + '/' + encodeURIComponent(g) + '/regenerate', { force });
          await refreshDailyOnly();
          showDashError('');
        } else if (act === 'lock') {
          const isLocked = btn.getAttribute('data-locked') === '1';
          await apiPost('/v1/admin/daily/' + encodeURIComponent(d) + '/' + encodeURIComponent(g) + '/lock', { locked: !isLocked });
          await refreshDailyOnly();
          showDashError('');
        }
      } catch (err) {
        showDashError('Daily action failed: ' + ((err && err.message) || 'Unknown error'));
      } finally {
        btn.disabled = false;
      }
    });
  }

  // Restore sessionStorage key if present in this tab
  let saved = '';
  try { saved = sessionStorage.getItem(STORAGE_KEY) || ''; } catch (_) {}
  if (saved) {
    $('key-input').value = saved;
    tryUnlock(saved);
  } else {
    $('key-input').focus();
  }
})();
</script>
</body>
</html>`;
}

export function createAdminDashboardRoute(): Hono {
  const app = new Hono();

  const serveDashboard = (c: Context) => {
    c.header('Cache-Control', 'no-store');
    return c.html(renderAdminDashboardHtml());
  };

  app.get('/admin', serveDashboard);
  app.get('/admin/', serveDashboard);

  return app;
}

export function createAdminRoutes(): Hono {
  const app = new Hono();

  // Mount public HTML shell BEFORE /v1/admin/* API auth middleware
  app.route('/', createAdminDashboardRoute());

  app.use('/v1/admin/*', requireAdminKey);

  // Founder KPI overview: users, DAU/WAU/MAU, top games, recent registrations & logins
  app.get('/v1/admin/overview', async (c) => {
    const [totalsRes, activityRes, authTodayRes, topGamesRes, recentEventsRes] = await Promise.all([
      pool.query<{
        users: number;
        linked_users: number;
        email_users: number;
        guest_users: number;
        apple_users: number;
        google_users: number;
        plus_active: number;
        total_runs: string;
        total_points: string;
      }>(
        `SELECT
           (SELECT COUNT(*)::int FROM users WHERE deleted_at IS NULL) AS users,
           (SELECT COUNT(*)::int FROM users WHERE deleted_at IS NULL AND auth_provider <> 'anonymous') AS linked_users,
           (SELECT COUNT(*)::int FROM users WHERE deleted_at IS NULL AND auth_provider = 'email') AS email_users,
           (SELECT COUNT(*)::int FROM users WHERE deleted_at IS NULL AND auth_provider = 'anonymous') AS guest_users,
           (SELECT COUNT(*)::int FROM users WHERE deleted_at IS NULL AND auth_provider = 'apple') AS apple_users,
           (SELECT COUNT(*)::int FROM users WHERE deleted_at IS NULL AND auth_provider = 'google') AS google_users,
           (SELECT COUNT(*)::int
            FROM profiles p
            JOIN users u ON u.id = p.user_id
            WHERE u.deleted_at IS NULL
              AND p.is_plus = true
              AND (p.plus_expires_at IS NULL OR p.plus_expires_at > now())) AS plus_active,
           (SELECT COUNT(*)::text FROM puzzle_runs) AS total_runs,
           (SELECT COALESCE(SUM(p.total_points), 0)::text
            FROM profiles p
            JOIN users u ON u.id = p.user_id
            WHERE u.deleted_at IS NULL) AS total_points`,
      ),
      pool.query<{
        new_today: number;
        new_7d: number;
        dau: number;
        wau: number;
        mau: number;
      }>(
        `SELECT
           COUNT(*) FILTER (
             WHERE created_at >= date_trunc('day', now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC'
           )::int AS new_today,
           COUNT(*) FILTER (WHERE created_at >= now() - INTERVAL '7 days')::int AS new_7d,
           COUNT(*) FILTER (WHERE COALESCE(last_seen_at, updated_at) >= now() - INTERVAL '1 day')::int AS dau,
           COUNT(*) FILTER (WHERE COALESCE(last_seen_at, updated_at) >= now() - INTERVAL '7 days')::int AS wau,
           COUNT(*) FILTER (WHERE COALESCE(last_seen_at, updated_at) >= now() - INTERVAL '30 days')::int AS mau
         FROM users
         WHERE deleted_at IS NULL`,
      ),
      pool.query<{
        signups_today: number;
        logins_today: number;
      }>(
        `SELECT
           COUNT(*) FILTER (WHERE event_type IN ${SIGNUP_EVENT_TYPES_SQL})::int AS signups_today,
           COUNT(*) FILTER (WHERE event_type = 'login')::int AS logins_today
         FROM auth_events
         WHERE created_at >= date_trunc('day', now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC'`,
      ),
      pool.query<{
        game_id: string;
        runs: number;
        avg_score: number;
      }>(
        `SELECT game_id,
                COUNT(*)::int AS runs,
                ROUND(AVG(score)::numeric, 1)::float8 AS avg_score
         FROM puzzle_runs
         GROUP BY game_id
         ORDER BY runs DESC, game_id ASC
         LIMIT 10`,
      ),
      pool.query<{
        id: string;
        user_id: string;
        event_type: string;
        auth_provider: string | null;
        email: string | null;
        platform: string;
        app_version: string | null;
        metadata: Record<string, unknown>;
        created_at: Date;
        display_name: string | null;
        country_flag: string | null;
      }>(
        `SELECT e.id,
                e.user_id,
                e.event_type,
                u.auth_provider,
                u.email,
                e.platform,
                e.app_version,
                e.metadata,
                e.created_at,
                p.display_name,
                p.country_flag
         FROM auth_events e
         LEFT JOIN users u ON u.id = e.user_id
         LEFT JOIN profiles p ON p.user_id = e.user_id
         ORDER BY e.created_at DESC
         LIMIT 25`,
      ),
    ]);

    const t = totalsRes.rows[0];
    const a = activityRes.rows[0];
    const authToday = authTodayRes.rows[0];

    return c.json({
      generatedAt: new Date().toISOString(),
      totals: {
        users: t?.users ?? 0,
        linkedUsers: t?.linked_users ?? 0,
        emailUsers: t?.email_users ?? 0,
        guestUsers: t?.guest_users ?? 0,
        appleUsers: t?.apple_users ?? 0,
        googleUsers: t?.google_users ?? 0,
        plusActive: t?.plus_active ?? 0,
        totalRuns: Number(t?.total_runs ?? 0),
        totalPoints: Number(t?.total_points ?? 0),
      },
      activity: {
        newToday: a?.new_today ?? 0,
        new7d: a?.new_7d ?? 0,
        dau: a?.dau ?? 0,
        wau: a?.wau ?? 0,
        mau: a?.mau ?? 0,
        signupsToday: authToday?.signups_today ?? 0,
        loginsToday: authToday?.logins_today ?? 0,
      },
      topGames: topGamesRes.rows.map((r) => ({
        gameId: r.game_id,
        runs: r.runs,
        avgScore: r.avg_score,
      })),
      recentAuthEvents: recentEventsRes.rows.map((r) => ({
        id: r.id,
        userId: r.user_id,
        eventType: r.event_type,
        authProvider: r.auth_provider,
        email: r.email,
        platform: r.platform,
        appVersion: r.app_version,
        metadata: r.metadata,
        createdAt: r.created_at.toISOString(),
        displayName: r.display_name,
        countryFlag: r.country_flag,
      })),
    });
  });

  // Live sign-up and sign-in event feed
  app.get('/v1/admin/auth-events', async (c) => {
    const rawType = (c.req.query('type') ?? 'all').trim().toLowerCase();
    const type: 'all' | 'signup' | 'login' =
      rawType === 'signup' || rawType === 'login' ? rawType : 'all';

    const rawLimit = Number(c.req.query('limit') ?? '50');
    const limit = Number.isFinite(rawLimit)
      ? Math.max(1, Math.min(200, Math.floor(rawLimit)))
      : 50;

    let whereClause = '';
    if (type === 'signup') {
      whereClause = `WHERE e.event_type IN ${SIGNUP_EVENT_TYPES_SQL}`;
    } else if (type === 'login') {
      whereClause = `WHERE e.event_type = 'login'`;
    }

    const res = await pool.query<{
      id: string;
      user_id: string;
      event_type: string;
      auth_provider: string | null;
      email: string | null;
      display_name: string | null;
      country_flag: string | null;
      platform: string;
      app_version: string | null;
      metadata: Record<string, unknown>;
      created_at: Date;
    }>(
      `SELECT e.id,
              e.user_id,
              e.event_type,
              u.auth_provider,
              u.email,
              p.display_name,
              p.country_flag,
              e.platform,
              e.app_version,
              e.metadata,
              e.created_at
       FROM auth_events e
       LEFT JOIN users u ON u.id = e.user_id
       LEFT JOIN profiles p ON p.user_id = e.user_id
       ${whereClause}
       ORDER BY e.created_at DESC
       LIMIT $1`,
      [limit],
    );

    return c.json({
      count: res.rows.length,
      events: res.rows.map((r) => ({
        id: r.id,
        userId: r.user_id,
        eventType: r.event_type,
        authProvider: r.auth_provider,
        email: r.email,
        displayName: r.display_name,
        countryFlag: r.country_flag,
        platform: r.platform,
        appVersion: r.app_version,
        metadata: r.metadata,
        createdAt: r.created_at.toISOString(),
      })),
    });
  });

  // Read-only player search for founder/support inspection
  app.get('/v1/admin/users', async (c) => {
    const search = (c.req.query('search') ?? '').trim();
    const rawLimit = Number(c.req.query('limit') ?? '50');
    const limit = Number.isFinite(rawLimit)
      ? Math.max(1, Math.min(100, Math.floor(rawLimit)))
      : 50;

    const params: unknown[] = [];
    let whereClause = 'WHERE u.deleted_at IS NULL';

    if (search) {
      if (UUID_RE.test(search)) {
        params.push(search);
        whereClause += ` AND u.id = $${params.length}::uuid`;
      } else {
        params.push(`%${search}%`);
        whereClause += ` AND (p.display_name ILIKE $${params.length} OR u.email ILIKE $${params.length})`;
      }
    }

    params.push(limit);

    const res = await pool.query<{
      id: string;
      auth_provider: string;
      email: string | null;
      platform: string;
      app_version: string | null;
      timezone: string;
      coin_balance: number;
      streak_freezes: number;
      created_at: Date;
      last_login_at: Date | null;
      last_seen_at: Date | null;
      display_name: string;
      country_flag: string;
      mind_score: number;
      total_points: string;
      total_solved: number;
      streak_current: number;
      is_plus: boolean;
      plus_plan: string | null;
      plus_expires_at: Date | null;
      is_tester: boolean;
      rank_points: string;
      rank_hidden: boolean;
    }>(
      `SELECT u.id, u.auth_provider, u.email, u.is_tester, u.platform, u.app_version, u.timezone,
              u.coin_balance, u.streak_freezes, u.created_at, u.last_login_at, u.last_seen_at,
              p.display_name, p.country_flag, p.mind_score, p.total_points::text,
              p.total_solved, p.streak_current, p.is_plus, p.plus_plan, p.plus_expires_at,
              p.rank_points::text, p.rank_hidden
       FROM users u
       JOIN profiles p ON p.user_id = u.id
       ${whereClause}
       ORDER BY u.created_at DESC
       LIMIT $${params.length}`,
      params,
    );

    return c.json({
      count: res.rows.length,
      users: res.rows.map((r) => ({
        userId: r.id,
        authProvider: r.auth_provider,
        email: r.email,
        platform: r.platform,
        appVersion: r.app_version,
        timezone: r.timezone,
        coins: r.coin_balance,
        streakFreezes: r.streak_freezes,
        displayName: r.display_name,
        countryFlag: r.country_flag,
        mindScore: r.mind_score,
        totalPoints: Number(r.total_points),
        totalSolved: r.total_solved,
        streakCurrent: r.streak_current,
        isPlus: r.is_plus,
        plusPlan: r.plus_plan,
        plusExpiresAt: r.plus_expires_at?.toISOString() ?? null,
        createdAt: r.created_at.toISOString(),
        lastLoginAt: r.last_login_at?.toISOString() ?? null,
        lastSeenAt: r.last_seen_at?.toISOString() ?? null,
        isTester: r.is_tester,
        rankPoints: Number(r.rank_points),
        rankHidden: r.rank_hidden,
      })),
    });
  });

  // Tester accounts (free demo purchases, never on Ranks) and hiding a player from Ranks
  app.post('/v1/admin/users/:userId/flags', async (c) => {
    const userId = c.req.param('userId').trim();
    if (!UUID_RE.test(userId)) {
      return c.json({ error: 'invalid_user_id', message: 'userId must be a valid UUID' }, 400);
    }
    const parsed = adminFlagsSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) {
      return c.json({ error: 'validation_error', message: 'Provide tester or rankHidden' }, 400);
    }
    const { tester, rankHidden } = parsed.data;
    const res = await withTransaction(async (client) => {
      const u = await client.query<{ is_tester: boolean }>(
        `UPDATE users SET is_tester = COALESCE($1, is_tester), updated_at = now()
         WHERE id = $2 AND deleted_at IS NULL RETURNING is_tester`,
        [tester ?? null, userId],
      );
      if (!u.rows[0]) return null;
      if (tester === false) {
        // demo Plus ends with the tester role; a real store or support grant is left alone
        await client.query(
          `UPDATE profiles SET is_plus = false, plus_plan = NULL, plus_expires_at = NULL
           WHERE user_id = $1 AND NOT EXISTS (
             SELECT 1 FROM iap_transactions t
             WHERE t.user_id = $1 AND t.tx_type = 'subscription' AND t.status = 'active' AND t.expires_at > now())`,
          [userId],
        );
      }
      const p = await client.query<{ rank_hidden: boolean }>(
        `UPDATE profiles SET rank_hidden = COALESCE($1, rank_hidden), updated_at = now()
         WHERE user_id = $2 RETURNING rank_hidden`,
        [rankHidden ?? tester ?? null, userId],
      );
      return { isTester: u.rows[0].is_tester, rankHidden: p.rows[0]?.rank_hidden ?? false };
    });
    if (!res) return c.json({ error: 'not_found', message: 'User not found' }, 404);
    return c.json({ ok: true, userId, ...res });
  });

  // IAP & subscription summary
  app.get('/v1/admin/revenue', async (c) => {
    const [byProductRes, recentTxRes] = await Promise.all([
      pool.query<{
        store: string;
        product_id: string;
        tx_type: string;
        status: string;
        tx_count: number;
      }>(
        `SELECT store, product_id, tx_type, status, COUNT(*)::int AS tx_count
         FROM iap_transactions
         GROUP BY store, product_id, tx_type, status
         ORDER BY tx_count DESC, product_id ASC`,
      ),
      pool.query<{
        id: string;
        user_id: string;
        store: string;
        store_tx_id: string;
        product_id: string;
        tx_type: string;
        status: string;
        expires_at: Date | null;
        created_at: Date;
        display_name: string | null;
      }>(
        `SELECT t.id, t.user_id, t.store, t.store_tx_id, t.product_id,
                t.tx_type, t.status, t.expires_at, t.created_at, p.display_name
         FROM iap_transactions t
         LEFT JOIN profiles p ON p.user_id = t.user_id
         ORDER BY t.created_at DESC
         LIMIT 30`,
      ),
    ]);

    return c.json({
      generatedAt: new Date().toISOString(),
      breakdown: byProductRes.rows.map((r) => ({
        store: r.store,
        productId: r.product_id,
        txType: r.tx_type,
        status: r.status,
        count: r.tx_count,
      })),
      recentTransactions: recentTxRes.rows.map((r) => ({
        id: r.id,
        userId: r.user_id,
        displayName: r.display_name,
        store: r.store,
        storeTxId: r.store_tx_id,
        productId: r.product_id,
        txType: r.tx_type,
        status: r.status,
        expiresAt: r.expires_at?.toISOString() ?? null,
        createdAt: r.created_at.toISOString(),
      })),
    });
  });

  // Customer support grant tool (gold compensation, promo Plus, or streak freezes)
  app.post('/v1/admin/users/:userId/grant', async (c) => {
    const userId = c.req.param('userId').trim();
    if (!UUID_RE.test(userId)) {
      return c.json({ error: 'invalid_user_id', message: 'userId must be a valid UUID' }, 400);
    }

    let rawBody: unknown;
    try {
      rawBody = await c.req.json();
    } catch {
      return c.json({ error: 'invalid_json', message: 'Malformed JSON body' }, 400);
    }

    const parsed = adminGrantSchema.safeParse(rawBody);
    if (!parsed.success) {
      return c.json(
        { error: 'validation_error', message: parsed.error.issues[0]?.message ?? 'Invalid grant' },
        400,
      );
    }

    const { gold, plusDays, plusPlan, streakFreezes, note } = parsed.data;
    const grantRef = `admin_grant:${randomUUID()}`;

    const outcome = await withTransaction(async (client) => {
      const uRes = await client.query<{ coin_balance: number; streak_freezes: number }>(
        `SELECT coin_balance, streak_freezes FROM users WHERE id = $1 AND deleted_at IS NULL FOR UPDATE`,
        [userId],
      );
      const user = uRes.rows[0];
      if (!user) return null;

      let newCoins = user.coin_balance;
      let newFreezes = user.streak_freezes;

      if (gold) {
        newCoins += gold;
        await client.query(
          `UPDATE users SET coin_balance = $1, updated_at = now() WHERE id = $2`,
          [newCoins, userId],
        );
        await client.query(
          `INSERT INTO wallet_ledger (user_id, delta, balance_after, reason, ref_id, metadata)
           VALUES ($1, $2, $3, 'admin_adjust', $4, $5::jsonb)`,
          [userId, gold, newCoins, grantRef, JSON.stringify({ note })],
        );
      }

      if (streakFreezes) {
        newFreezes += streakFreezes;
        await client.query(
          `UPDATE users SET streak_freezes = $1, updated_at = now() WHERE id = $2`,
          [newFreezes, userId],
        );
      }

      let plusExpiresAt: Date | null = null;
      if (plusDays) {
        const plan = plusPlan ?? (plusDays >= 300 ? 'annual' : 'monthly');
        plusExpiresAt = new Date(Date.now() + plusDays * 86_400_000);
        await client.query(
          `UPDATE profiles
           SET is_plus = true,
               plus_plan = $1,
               plus_expires_at = GREATEST(COALESCE(plus_expires_at, now()), $2::timestamptz),
               updated_at = now()
           WHERE user_id = $3`,
          [plan, plusExpiresAt, userId],
        );
        await client.query(
          `INSERT INTO iap_transactions (
             user_id, store, store_tx_id, product_id, tx_type, status, expires_at, raw_payload
           ) VALUES ($1, 'promo', $2, $3, 'subscription', 'active', $4, $5::jsonb)`,
          [
            userId,
            grantRef,
            plan === 'annual' ? 'brainbow_plus_annual' : 'brainbow_plus_monthly',
            plusExpiresAt,
            JSON.stringify({ note, plusDays }),
          ],
        );
        await ensureMonthlyPlusFreezeRefill(client, userId, true, Date.now());
        const freezeRow = await client.query<{ streak_freezes: number }>(
          `SELECT streak_freezes FROM users WHERE id = $1`,
          [userId],
        );
        newFreezes = freezeRow.rows[0]?.streak_freezes ?? newFreezes;
      }

      return {
        userId,
        coins: newCoins,
        streakFreezes: newFreezes,
        plusExpiresAt: plusExpiresAt?.toISOString() ?? null,
        grantRef,
      };
    });

    if (!outcome) {
      return c.json({ error: 'not_found', message: 'User not found' }, 404);
    }

    return c.json({ ok: true, ...outcome });
  });

  return app;
}

#!/usr/bin/env node
/* Brainbow local dev launcher: one command for the web app and the API, with no extra dependencies.

   npm run dev                 web on :8765 + API on :3001 (rebuilds the API first if its source changed)
   npm run dev -- --no-api     web only (the app runs offline-first without the API)
   npm run dev -- --lan        also listen on your Wi-Fi address, to open the app on a phone
   npm run dev:check           only report what is running; starts nothing

   Git worktrees: each checkout serves its own files. If :8765 already serves another checkout, this one takes
   the next free port (8766, 8767...) and prints it. They share the API on :3001 when one is running.

   Why this exists: servers started from an editor or agent session belong to that session and are killed when
   it ends, so the page suddenly "cannot be reached". This launcher runs in its own console window
   (start-dev.cmd), restarts the API if it crashes, refuses to start twice on the same port, and prints a clear
   reason when something cannot start. */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { WEB_FILES } from './build-web.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const API_DIR = path.join(ROOT, 'backend');
const args = new Set(process.argv.slice(2));
let WEB_PORT = Number(process.env.WEB_PORT || 8765);
const API_PORT = Number(process.env.API_PORT || 3001);
const LAN = args.has('--lan');
const CHECK_ONLY = args.has('--check');
const NO_API = args.has('--no-api');

const c = (n, s) => (process.stdout.isTTY ? `\x1b[${n}m${s}\x1b[0m` : s);
const tag = { web: c(36, '[web]'), api: c(35, '[api]'), dev: c(33, '[dev]') };
const log = (t, ...m) => console.log(tag[t], ...m);

/* ---------- probes ---------- */
function probe(url, ms = 2500) {
  return new Promise((resolve) => {
    const req = http.get(url, { timeout: ms }, (res) => { res.resume(); resolve(res.statusCode); });
    req.on('timeout', () => { req.destroy(); resolve(0); });
    req.on('error', () => resolve(0));
  });
}
/* which checkout a running dev server serves (main folder or a git worktree): each sends its folder in a header */
const ROOT_ID = encodeURIComponent(ROOT.toLowerCase());
function servedRoot(port) {
  return new Promise((resolve) => {
    const req = http.request(`http://127.0.0.1:${port}/brainbow.html`, { method: 'HEAD', timeout: 2500 }, (res) => {
      res.resume(); resolve(res.statusCode === 200 ? (res.headers['x-brainbow-root'] || 'other') : '');
    });
    req.on('timeout', () => { req.destroy(); resolve(''); });
    req.on('error', () => resolve(''));
    req.end();
  });
}
function portOwner(port) {
  if (process.platform !== 'win32') return '';
  const r = spawnSync('netstat', ['-ano', '-p', 'tcp'], { encoding: 'utf8' });
  const line = (r.stdout || '').split(/\r?\n/).find((l) => new RegExp(`:${port}\\s.*LISTENING`).test(l));
  if (!line) return '';
  const pid = line.trim().split(/\s+/).pop();
  const t = spawnSync('tasklist', ['/FI', `PID eq ${pid}`, '/FO', 'CSV', '/NH'], { encoding: 'utf8' });
  const name = ((t.stdout || '').split(',')[0] || '').replace(/"/g, '');
  return `${name || 'unknown'} (PID ${pid})`;
}
function lanAddresses() {
  return Object.values(os.networkInterfaces()).flat()
    .filter((a) => a && a.family === 'IPv4' && !a.internal).map((a) => a.address);
}

if (CHECK_ONLY) {
  const web = await probe(`http://127.0.0.1:${WEB_PORT}/brainbow.html`);
  const who = web ? await servedRoot(WEB_PORT) : '';
  if (who && who !== ROOT_ID) console.log(c(33, `note: :${WEB_PORT} serves ${who === 'other' ? 'another checkout' : decodeURIComponent(who)}, not this folder`));
  const api = await probe(`http://127.0.0.1:${API_PORT}/health`);
  console.log(`web  :${WEB_PORT}  ${web ? c(32, 'up ' + web) : c(31, 'down') + (portOwner(WEB_PORT) ? ' (port held by ' + portOwner(WEB_PORT) + ')' : '')}`);
  console.log(`api  :${API_PORT}  ${api ? c(32, 'up ' + api) : c(31, 'down') + (portOwner(API_PORT) ? ' (port held by ' + portOwner(API_PORT) + ')' : '')}`);
  if (!web || !api) console.log('\nStart them with start-dev.cmd (double-click) or: npm run dev');
  process.exit(web && (api || NO_API) ? 0 : 1);
}

/* ---------- static web server (mirrors vercel.json: / -> brainbow.html, no-cache for code) ---------- */
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
};
/* only what the real website serves (scripts/build-web.mjs); the rest of the repository answers 404 there and here */
const isWeb = (rel) => WEB_FILES.includes(rel.replace(/\\/g, '/').split('/')[0]);

function startWeb() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      let p;
      try { p = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400).end(); return; }
      if (p === '/') p = '/brainbow.html';
      const rel = path.normalize(p).replace(/^([/\\])+/, '');
      const file = path.join(ROOT, rel);
      if (!file.startsWith(ROOT + path.sep) || !isWeb(rel)) { res.writeHead(404).end('Not found'); return; }
      fs.stat(file, (err, st) => {
        if (err || !st.isFile()) { res.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found'); return; }
        const ext = path.extname(file).toLowerCase();
        const immutable = /^(fonts|js[\\/]vendor)[\\/]/.test(rel);
        res.writeHead(200, {
          'Content-Type': MIME[ext] || 'application/octet-stream',
          'Content-Length': st.size,
          /* code is never cached locally, so an edit shows on a normal reload (no Ctrl+Shift+R needed) */
          'Cache-Control': immutable ? 'public, max-age=31536000, immutable' : 'no-cache',
          'X-Brainbow-Root': ROOT_ID,
        });
        if (req.method === 'HEAD') { res.end(); return; }
        fs.createReadStream(file).pipe(res);
      });
    });
    server.on('error', async (e) => {
      if (e.code === 'EADDRINUSE') {
        const who = await servedRoot(WEB_PORT);
        if (who === ROOT_ID) { log('web', `already running on :${WEB_PORT}, reusing it.`); resolve(null); return; }
        /* another checkout (the main folder or another worktree) has this port: take the next one, never show its code */
        if (who && !process.env.WEB_PORT && WEB_PORT < 8775) {
          log('web', `:${WEB_PORT} is serving another checkout, trying :${WEB_PORT + 1} for this folder.`);
          WEB_PORT += 1; server.listen(WEB_PORT, LAN ? '0.0.0.0' : '127.0.0.1'); return;
        }
        log('web', c(31, `port ${WEB_PORT} is taken by ${portOwner(WEB_PORT) || 'another program'}.`),
          `Close it, or run with WEB_PORT=8766.`);
        process.exit(1);
      }
      throw e;
    });
    server.listen(WEB_PORT, LAN ? '0.0.0.0' : '127.0.0.1', () => resolve(server));
  });
}

/* ---------- API (backend/), supervised ---------- */
function newestMtime(dir) {
  let t = 0;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const f = path.join(dir, e.name);
    t = Math.max(t, e.isDirectory() ? newestMtime(f) : fs.statSync(f).mtimeMs);
  }
  return t;
}
function buildApiIfStale() {
  const out = path.join(API_DIR, 'dist', 'index.js');
  const stale = !fs.existsSync(out) || newestMtime(path.join(API_DIR, 'src')) > fs.statSync(out).mtimeMs;
  if (!stale) return true;
  log('api', 'source changed since the last build, compiling...');
  const tsc = path.join(API_DIR, 'node_modules', 'typescript', 'bin', 'tsc');
  if (!fs.existsSync(tsc)) { log('api', c(31, 'backend dependencies missing: run `npm install` in backend/.')); return false; }
  const r = spawnSync(process.execPath, [tsc], { cwd: API_DIR, stdio: 'inherit' });
  if (r.status !== 0) { log('api', c(31, 'TypeScript build failed (see above). Starting the last good build if there is one.')); }
  return fs.existsSync(out);
}

let api = null, stopping = false;
const crashes = [];
function startApi() {
  api = spawn(process.execPath, ['dist/index.js'], { cwd: API_DIR, env: { ...process.env, PORT: String(API_PORT) }, stdio: ['ignore', 'pipe', 'pipe'] });
  const pipe = (s) => s.on('data', (d) => String(d).split(/\r?\n/).filter(Boolean).forEach((l) => log('api', l)));
  pipe(api.stdout); pipe(api.stderr);
  api.on('exit', (code) => {
    api = null;
    if (stopping) return;
    const now = Date.now(); crashes.push(now);
    while (crashes.length && now - crashes[0] > 60_000) crashes.shift();
    if (crashes.length > 4) {
      log('api', c(31, 'crashed 5 times in a minute; not restarting. Fix the error above, then press Ctrl+C and start again.'));
      log('web', 'the app keeps working offline in the meantime.');
      return;
    }
    const wait = 1000 * crashes.length;
    log('api', c(33, `exited (code ${code}). Restarting in ${wait / 1000}s...`));
    setTimeout(() => { buildApiIfStale(); startApi(); }, wait);
  });
}

async function waitFor(url, ms) {
  const end = Date.now() + ms;
  while (Date.now() < end) { if (await probe(url, 1500)) return true; await new Promise((r) => setTimeout(r, 400)); }
  return false;
}

/* ---------- go ---------- */
const web = await startWeb();
let apiState = 'off (--no-api)';
if (!NO_API) {
  if (await probe(`http://127.0.0.1:${API_PORT}/health`)) {
    apiState = 'already running, reused';
  } else if (portOwner(API_PORT)) {
    apiState = c(31, `port ${API_PORT} is taken by ${portOwner(API_PORT)}`);
  } else if (!fs.existsSync(path.join(API_DIR, '.env'))) {
    apiState = c(33, 'skipped: backend/.env is missing (copy backend/.env.example). The app runs offline.');
  } else if (buildApiIfStale()) {
    startApi();
    apiState = (await waitFor(`http://127.0.0.1:${API_PORT}/health`, 20_000)) ? c(32, 'up') : c(31, 'did not answer /health within 20s (see [api] lines)');
  } else apiState = c(31, 'could not build');
}

const lan = LAN ? lanAddresses() : [];
console.log('\n' + c(1, '  Brainbow is running') + '\n');
console.log(`  App     http://127.0.0.1:${WEB_PORT}/brainbow.html`);
lan.forEach((ip) => console.log(`  Phone   http://${ip}:${WEB_PORT}/brainbow.html`));
console.log(`  API     http://127.0.0.1:${API_PORT}  ${apiState}`);
if (!NO_API) console.log(`  Admin   http://127.0.0.1:${API_PORT}/admin`);
console.log('\n  Keep this window open while testing. Ctrl+C stops everything.\n');

function stop() {
  if (stopping) return; stopping = true;
  log('dev', 'stopping...');
  if (web) web.close();
  if (api) { api.kill('SIGINT'); setTimeout(() => process.exit(0), 3000).unref(); } else process.exit(0);
  api && api.on('exit', () => process.exit(0));
}
process.on('SIGINT', stop);
process.on('SIGTERM', stop);

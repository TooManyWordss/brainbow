import { randomUUID } from 'node:crypto';
import { Hono, type Context, type MiddlewareHandler } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { cors } from 'hono/cors';
import { getPoolStats, pool } from './db/pool.js';
import { createAdminRoutes } from './modules/admin.js';
import { createAuthRoutes } from './modules/auth.js';
import { createBillingRoutes } from './modules/billing.js';
import { createBootstrapRoutes } from './modules/bootstrap.js';
import { createConfigRoutes } from './modules/config.js';
import { createDailyRoutes } from './modules/daily.js';
import { createDictionaryRoutes } from './modules/dictionary.js';
import { createLeaderboardRoutes } from './modules/leaderboard.js';
import { createLegalRoutes } from './modules/legal.js';
import { createPlayRoutes } from './modules/plays.js';
import { createSyncRoutes } from './modules/sync.js';
import { createTelemetryRoutes, recordError } from './modules/telemetry.js';

const MAX_BODY_BYTES = 256 * 1024; // 256 KB

function getAllowedOrigins(): Set<string> {
  const defaults = [
    'capacitor://localhost',
    'http://localhost',
    'https://localhost',
    'http://localhost:3000',
    'http://localhost:5173',
    'http://localhost:8000',
    'http://localhost:8080',
    'http://localhost:8765',
    'http://127.0.0.1:5173',
    'http://127.0.0.1:3000',
    'http://127.0.0.1:8000',
    'http://127.0.0.1:8765',
  ];
  const fromEnv = (process.env.CORS_ORIGINS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return new Set([...defaults, ...fromEnv]);
}

interface RateBucket {
  count: number;
  resetAt: number;
}

const RATE_LIMIT_PRUNE_THRESHOLD = 5_000;
const RATE_LIMIT_MAX_BUCKETS = 15_000;

function extractClientIp(c: Context): string {
  // Prefer single-IP headers injected by trusted edge/reverse proxies
  const directIp =
    c.req.header('cf-connecting-ip')?.trim() ||
    c.req.header('fly-client-ip')?.trim() ||
    c.req.header('x-vercel-forwarded-for')?.split(',').pop()?.trim();
  if (directIp) return directIp.slice(0, 64);

  // Never trust spoofable leftmost X-Forwarded-For hop; take the rightmost proxy-appended client IP
  // (or Nth from right when TRUSTED_PROXY_HOPS > 1). Single-IP headers (including tests) resolve to hops[0].
  const xff = c.req.header('x-forwarded-for');
  if (xff) {
    const hops = xff
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (hops.length > 0) {
      const parsedHops = Number.parseInt(process.env.TRUSTED_PROXY_HOPS || '1', 10);
      const trustedHops = Number.isFinite(parsedHops) && parsedHops >= 1 ? parsedHops : 1;
      const idx = Math.max(0, hops.length - trustedHops);
      return hops[idx]!.slice(0, 64);
    }
  }

  const realIp = c.req.header('x-real-ip')?.trim();
  if (realIp) return realIp.slice(0, 64);

  const env = c.env as { incoming?: { socket?: { remoteAddress?: string } } } | undefined;
  const socketIp = env?.incoming?.socket?.remoteAddress?.trim();
  if (socketIp) return socketIp.slice(0, 64);

  return 'local';
}

function createRateLimiter(opts: {
  scope: string;
  windowMs: number;
  max: number;
}): MiddlewareHandler {
  const buckets = new Map<string, RateBucket>();

  return async (c, next) => {
    const now = Date.now();
    const ip = extractClientIp(c);
    const key = `${ip}:${opts.scope}`;

    let bucket = buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + opts.windowMs };
    }
    // Refresh LRU order (oldest entries stay at the front of the Map)
    buckets.delete(key);
    buckets.set(key, bucket);

    bucket.count += 1;
    const remaining = Math.max(0, opts.max - bucket.count);
    const resetSec = Math.ceil(bucket.resetAt / 1000);

    c.header('X-RateLimit-Limit', String(opts.max));
    c.header('X-RateLimit-Remaining', String(remaining));
    c.header('X-RateLimit-Reset', String(resetSec));

    if (buckets.size > RATE_LIMIT_PRUNE_THRESHOLD) {
      for (const [k, b] of buckets) {
        if (b.resetAt <= now) buckets.delete(k);
      }
      // Bounded LRU eviction if flooded with unique IPs (never globally wipe active buckets)
      if (buckets.size > RATE_LIMIT_MAX_BUCKETS) {
        const evictCount = Math.max(
          buckets.size - RATE_LIMIT_MAX_BUCKETS,
          Math.ceil(RATE_LIMIT_MAX_BUCKETS * 0.1),
        );
        let evicted = 0;
        for (const k of buckets.keys()) {
          if (evicted >= evictCount) break;
          if (k === key) continue;
          buckets.delete(k);
          evicted += 1;
        }
      }
    }

    if (bucket.count > opts.max) {
      c.header('Retry-After', String(Math.max(1, Math.ceil((bucket.resetAt - now) / 1000))));
      return c.json(
        { error: 'rate_limited', message: 'Too many requests, please retry shortly' },
        429,
      );
    }

    await next();
  };
}

export function createApp(): Hono {
  const app = new Hono();
  const allowedOrigins = getAllowedOrigins();
  const shouldLogRequests =
    process.env.LOG_REQUESTS === 'true' ||
    (process.env.NODE_ENV === 'production' && process.env.LOG_REQUESTS !== 'false');

  // Security headers + Request ID + Structured Access Logging
  app.use('*', async (c, next) => {
    const incomingReqId = c.req.header('X-Request-Id')?.trim();
    const requestId =
      incomingReqId && incomingReqId.length <= 64 ? incomingReqId : randomUUID();
    const startMs = Date.now();

    c.header('X-Request-Id', requestId);
    c.header('X-Content-Type-Options', 'nosniff');
    c.header('X-Frame-Options', 'DENY');
    c.header('Referrer-Policy', 'no-referrer');
    c.header('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
    if (process.env.NODE_ENV === 'production') {
      c.header('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }

    await next();

    if (shouldLogRequests) {
      console.log(
        JSON.stringify({
          level: c.res.status >= 500 ? 'error' : 'info',
          requestId,
          method: c.req.method,
          path: c.req.path,
          status: c.res.status,
          durationMs: Date.now() - startMs,
          platform: c.req.header('X-Brainbow-Platform') || undefined,
        }),
      );
    }
  });

  // CORS
  app.use(
    '*',
    cors({
      origin: (origin) => {
        if (!origin) return '*';
        if (allowedOrigins.has('*') || allowedOrigins.has(origin)) return origin;
        if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) return origin;
        // dev only: a phone on the same Wi-Fi opening the app from this machine (npm run dev:lan)
        if (
          process.env.NODE_ENV !== 'production' &&
          /^http:\/\/(10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+):\d+$/i.test(origin)
        )
          return origin;
        return '';
      },
      allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowHeaders: [
        'Content-Type',
        'Authorization',
        'X-Brainbow-Platform',
        'X-Brainbow-Version',
        'X-Admin-Key',
        'X-Request-Id',
        'If-None-Match',
      ],
      exposeHeaders: [
        'X-RateLimit-Limit',
        'X-RateLimit-Remaining',
        'X-RateLimit-Reset',
        'X-Request-Id',
        'ETag',
      ],
      maxAge: 86400,
    }),
  );

  // Body size protection on API routes (checks both Content-Length header and actual streamed bytes)
  app.use('/v1/*', async (c, next) => {
    const contentLength = Number(c.req.header('content-length') ?? '0');
    if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
      return c.json(
        { error: 'payload_too_large', message: 'Request body exceeds 256 KB limit' },
        413,
      );
    }
    await next();
  });
  app.use(
    '/v1/*',
    bodyLimit({
      maxSize: MAX_BODY_BYTES,
      onError: (c) =>
        c.json(
          { error: 'payload_too_large', message: 'Request body exceeds 256 KB limit' },
          413,
        ),
    }),
  );

  // Tiered rate limiters
  app.use('/v1/auth/*', createRateLimiter({ scope: 'auth', windowMs: 60_000, max: 60 }));
  // guessing passwords or codes, and flooding someone's inbox, get much less room
  app.use('/v1/auth/login', createRateLimiter({ scope: 'login', windowMs: 60_000, max: 12 }));
  app.use('/v1/auth/password/forgot', createRateLimiter({ scope: 'forgot', windowMs: 10 * 60_000, max: 8 }));
  app.use('/v1/auth/password/reset', createRateLimiter({ scope: 'reset', windowMs: 10 * 60_000, max: 20 }));
  app.use('/v1/auth/anonymous', createRateLimiter({ scope: 'guest', windowMs: 60_000, max: 20 }));
  app.use('/v1/telemetry', createRateLimiter({ scope: 'telemetry', windowMs: 60_000, max: 30 }));
  app.use('/v1/admin/*', createRateLimiter({ scope: 'admin', windowMs: 60_000, max: 60 }));
  app.use('/v1/dictionary/check', createRateLimiter({ scope: 'dictionary', windowMs: 60_000, max: 60 }));
  // up to 3,000 entries an answer; an app asks at most once in five minutes
  app.use('/v1/dictionary/learned', createRateLimiter({ scope: 'learned', windowMs: 60_000, max: 60 }));
  app.use('/v1/*', createRateLimiter({ scope: 'api', windowMs: 60_000, max: 300 }));

  app.get('/health', async (c) => {
    try {
      await pool.query('SELECT 1');
      return c.json({
        ok: true,
        db: 'up',
        version: '1.2.0',
        uptimeSec: Math.round(process.uptime()),
        pool: getPoolStats(),
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      console.error('[health] DB check failed:', err);
      return c.json({ ok: false, db: 'down' }, 503);
    }
  });

  app.route('/', createAuthRoutes());
  app.route('/', createBootstrapRoutes());
  app.route('/', createSyncRoutes());
  app.route('/', createPlayRoutes());
  app.route('/', createLeaderboardRoutes());
  app.route('/', createBillingRoutes());
  app.route('/', createConfigRoutes());
  app.route('/', createDailyRoutes());
  app.route('/', createDictionaryRoutes());
  app.route('/', createAdminRoutes());
  app.route('/', createTelemetryRoutes());
  app.route('/', createLegalRoutes());

  app.notFound((c) => {
    return c.json(
      { error: 'not_found', message: `Route ${c.req.method} ${c.req.path} not found` },
      404,
    );
  });

  app.onError(async (err, c) => {
    console.error('[api] Unhandled error:', err);
    // waits for the write: a serverless function may be frozen as soon as the answer is sent
    await recordError({
      source: 'api',
      message: err.message,
      stack: err.stack,
      place: `${c.req.method} ${c.req.path.replace(/[0-9a-f-]{36}/gi, ':id')}`,
    });
    return c.json(
      {
        error: 'internal_server_error',
        message: process.env.NODE_ENV === 'production' ? 'Internal server error' : err.message,
      },
      500,
    );
  });

  return app;
}

export const app = createApp();

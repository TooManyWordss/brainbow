import { randomUUID } from 'node:crypto';
import { Hono, type MiddlewareHandler } from 'hono';
import { cors } from 'hono/cors';
import { getPoolStats, pool } from './db/pool.js';
import { createAdminRoutes } from './modules/admin.js';
import { createAuthRoutes } from './modules/auth.js';
import { createBillingRoutes } from './modules/billing.js';
import { createBootstrapRoutes } from './modules/bootstrap.js';
import { createConfigRoutes } from './modules/config.js';
import { createDictionaryRoutes } from './modules/dictionary.js';
import { createLeaderboardRoutes } from './modules/leaderboard.js';
import { createLegalRoutes } from './modules/legal.js';
import { createSyncRoutes } from './modules/sync.js';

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

function createRateLimiter(opts: {
  scope: string;
  windowMs: number;
  max: number;
}): MiddlewareHandler {
  const buckets = new Map<string, RateBucket>();

  return async (c, next) => {
    const now = Date.now();
    const ip =
      c.req.header('x-forwarded-for')?.split(',')[0]?.trim() ||
      c.req.header('x-real-ip') ||
      'local';
    const key = `${ip}:${opts.scope}`;

    let bucket = buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + opts.windowMs };
      buckets.set(key, bucket);
    }

    bucket.count += 1;
    const remaining = Math.max(0, opts.max - bucket.count);
    const resetSec = Math.ceil(bucket.resetAt / 1000);

    c.header('X-RateLimit-Limit', String(opts.max));
    c.header('X-RateLimit-Remaining', String(remaining));
    c.header('X-RateLimit-Reset', String(resetSec));

    if (buckets.size > 5_000) {
      for (const [k, b] of buckets) {
        if (b.resetAt <= now) buckets.delete(k);
      }
      // Hard cap safety if flooded with unique IPs
      if (buckets.size > 15_000) {
        buckets.clear();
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

  // Body size protection on API routes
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

  // Tiered rate limiters
  app.use('/v1/auth/*', createRateLimiter({ scope: 'auth', windowMs: 60_000, max: 60 }));
  app.use('/v1/admin/*', createRateLimiter({ scope: 'admin', windowMs: 60_000, max: 60 }));
  app.use('/v1/dictionary/check', createRateLimiter({ scope: 'dictionary', windowMs: 60_000, max: 60 }));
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
  app.route('/', createLeaderboardRoutes());
  app.route('/', createBillingRoutes());
  app.route('/', createConfigRoutes());
  app.route('/', createDictionaryRoutes());
  app.route('/', createAdminRoutes());
  app.route('/', createLegalRoutes());

  app.notFound((c) => {
    return c.json(
      { error: 'not_found', message: `Route ${c.req.method} ${c.req.path} not found` },
      404,
    );
  });

  app.onError((err, c) => {
    console.error('[api] Unhandled error:', err);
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

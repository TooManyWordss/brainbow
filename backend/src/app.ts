import { Hono, type MiddlewareHandler } from 'hono';
import { cors } from 'hono/cors';
import { pool } from './db/pool.js';
import { createAdminRoutes } from './modules/admin.js';
import { createAuthRoutes } from './modules/auth.js';
import { createBillingRoutes } from './modules/billing.js';
import { createBootstrapRoutes } from './modules/bootstrap.js';
import { createLeaderboardRoutes } from './modules/leaderboard.js';
import { createSyncRoutes } from './modules/sync.js';

function getAllowedOrigins(): Set<string> {
  const defaults = [
    'capacitor://localhost',
    'http://localhost',
    'https://localhost',
    'http://localhost:3000',
    'http://localhost:5173',
    'http://localhost:8080',
    'http://127.0.0.1:5173',
    'http://127.0.0.1:3000',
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

function createRateLimiter(opts: { windowMs: number; max: number }): MiddlewareHandler {
  const buckets = new Map<string, RateBucket>();

  return async (c, next) => {
    const now = Date.now();
    const ip =
      c.req.header('x-forwarded-for')?.split(',')[0]?.trim() ||
      c.req.header('x-real-ip') ||
      'local';
    const key = `${ip}:${c.req.path.startsWith('/v1/webhooks') ? 'webhook' : 'api'}`;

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

    if (buckets.size > 10_000) {
      for (const [k, b] of buckets) {
        if (b.resetAt <= now) buckets.delete(k);
      }
    }

    if (bucket.count > opts.max) {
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

  app.use(
    '*',
    cors({
      origin: (origin) => {
        if (!origin) return '*';
        if (allowedOrigins.has('*') || allowedOrigins.has(origin)) return origin;
        if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) return origin;
        return '';
      },
      allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowHeaders: [
        'Content-Type',
        'Authorization',
        'X-Brainbow-Platform',
        'X-Brainbow-Version',
        'X-Admin-Key',
      ],
      exposeHeaders: ['X-RateLimit-Limit', 'X-RateLimit-Remaining', 'X-RateLimit-Reset'],
      maxAge: 86400,
    }),
  );

  app.use('/v1/*', createRateLimiter({ windowMs: 60_000, max: 300 }));

  app.get('/health', async (c) => {
    try {
      await pool.query('SELECT 1');
      return c.json({ ok: true, db: 'up', timestamp: new Date().toISOString() });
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
  app.route('/', createAdminRoutes());

  app.notFound((c) => {
    return c.json({ error: 'not_found', message: `Route ${c.req.method} ${c.req.path} not found` }, 404);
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

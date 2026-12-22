import type { IncomingMessage, ServerResponse } from 'node:http';
import { timingSafeEqual } from 'node:crypto';

function isAuthorizedCron(req: IncomingMessage): boolean {
  const cronSecret = process.env.CRON_SECRET?.trim();
  const auth = typeof req.headers.authorization === 'string' ? req.headers.authorization : '';
  if (!cronSecret || !auth) return false;
  const m = auth.match(/^Bearer\s+(.+)$/i);
  if (!m) return false;
  const a = Buffer.from(m[1]!.trim(), 'utf8');
  const b = Buffer.from(cronSecret, 'utf8');
  return a.length === b.length && timingSafeEqual(a, b);
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (!process.env.DATABASE_URL?.trim()) {
    res.statusCode = 503;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ ok: false, error: 'missing_env', missing: ['DATABASE_URL'] }));
    return;
  }

  try {
    const [{ verifyAdminKey }, { runNightlyDailyJob }] = await Promise.all([
      import('../../backend/src/modules/admin.js'),
      import('../../backend/src/modules/daily.js'),
    ]);

    const adminHeader = typeof req.headers['x-admin-key'] === 'string' ? req.headers['x-admin-key'] : undefined;
    if (verifyAdminKey(adminHeader) !== 'ok' && !isAuthorizedCron(req)) {
      res.statusCode = 401;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ error: 'unauthorized', message: 'CRON_SECRET or X-Admin-Key required' }));
      return;
    }

    const report = await runNightlyDailyJob({ daysAhead: 14 });
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ ok: true, ...report }));
  } catch (err) {
    console.error('[cron/daily] failed:', err);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(
      JSON.stringify({
        ok: false,
        error: 'cron_failed',
        message: err instanceof Error ? err.message : 'Cron execution failed',
      }),
    );
  }
}

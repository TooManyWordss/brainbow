import type { IncomingMessage, ServerResponse } from 'node:http';
import { timingSafeEqual } from 'node:crypto';
import { verifyAdminKey } from '../../backend/src/modules/admin.js';
import { runNightlyDailyJob } from '../../backend/src/modules/daily.js';

function isAuthorized(req: IncomingMessage): boolean {
  const adminHeader = typeof req.headers['x-admin-key'] === 'string' ? req.headers['x-admin-key'] : undefined;
  if (verifyAdminKey(adminHeader) === 'ok') return true;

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
  if (!isAuthorized(req)) {
    res.statusCode = 401;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'unauthorized', message: 'CRON_SECRET or X-Admin-Key required' }));
    return;
  }

  try {
    const report = await runNightlyDailyJob({ daysAhead: 14 });
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ ok: true, ...report }));
  } catch (err) {
    console.error('[cron/daily] failed:', err);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ ok: false, error: 'cron_failed' }));
  }
}

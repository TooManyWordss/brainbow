import type { IncomingMessage, ServerResponse } from 'node:http';
import { getRequestListener } from '@hono/node-server';

let listenerPromise: Promise<(req: IncomingMessage, res: ServerResponse) => void> | null = null;

function getListener() {
  if (!listenerPromise) {
    listenerPromise = import('../backend/src/app.js').then(({ app }) => getRequestListener(app.fetch));
  }
  return listenerPromise;
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const missing: string[] = [];
  if (!process.env.DATABASE_URL?.trim()) missing.push('DATABASE_URL');
  if (missing.length > 0) {
    res.statusCode = 503;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(
      JSON.stringify({
        ok: false,
        error: 'missing_env',
        missing,
        message: 'Set required environment variables in Vercel Project Settings and redeploy.',
      }),
    );
    return;
  }

  try {
    const listener = await getListener();
    listener(req, res);
  } catch (err) {
    listenerPromise = null;
    console.error('[api/v1] handler error:', err);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(
      JSON.stringify({
        ok: false,
        error: 'server_boot_failed',
        message: err instanceof Error ? err.message : 'Server initialization failed',
      }),
    );
  }
}

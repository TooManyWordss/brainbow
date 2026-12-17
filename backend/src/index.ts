import 'dotenv/config';
import { serve } from '@hono/node-server';
import { app } from './app.js';
import { closePool } from './db/pool.js';

const port = Number(process.env.PORT || 3001);

const server = serve(
  {
    fetch: app.fetch,
    port,
  },
  (info) => {
    console.log(`[brainbow-api] listening on http://localhost:${info.port}`);
  },
);

async function shutdown(signal: string): Promise<void> {
  console.log(`[brainbow-api] received ${signal}, shutting down...`);
  server.close(async () => {
    await closePool();
    process.exit(0);
  });
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));

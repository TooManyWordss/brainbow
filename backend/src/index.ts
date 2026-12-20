import 'dotenv/config';
import { serve } from '@hono/node-server';
import { app } from './app.js';
import { runMigrations } from './db/migrate.js';
import { closePool } from './db/pool.js';
import { validateStartupEnv } from './shared/env.js';

const { warnings } = validateStartupEnv();
for (const w of warnings) {
  console.warn(`[brainbow-api] WARN: ${w}`);
}

async function boot(): Promise<void> {
  if (process.env.AUTO_MIGRATE === 'true') {
    const report = await runMigrations();
    console.log(
      `[brainbow-api] migrations applied=${report.applied.length} skipped=${report.skipped.length}`,
    );
  }

  const port = Number(process.env.PORT || 3001);
  const hostname = process.env.HOST || '0.0.0.0';

  const server = serve(
    {
      fetch: app.fetch,
      port,
      hostname,
    },
    (info) => {
      console.log(`[brainbow-api] listening on http://${hostname}:${info.port}`);
    },
  );

  // Harden Node HTTP server timeouts against Slowloris & hung sockets
  // Keep headersTimeout > keepAliveTimeout per Node.js HTTP server recommendations.
  if ('keepAliveTimeout' in server) {
    server.keepAliveTimeout = 10_000;
    server.headersTimeout = 15_000;
    server.requestTimeout = 30_000;
  }

  let shuttingDown = false;
  async function shutdown(signal: string): Promise<void> {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[brainbow-api] received ${signal}, shutting down cleanly...`);

    const forceTimer = setTimeout(() => {
      console.error('[brainbow-api] forced exit after 10s shutdown timeout');
      process.exit(1);
    }, 10_000);
    forceTimer.unref();

    server.close(async () => {
      await closePool().catch((err) => console.error('[brainbow-api] pool close error:', err));
      clearTimeout(forceTimer);
      process.exit(0);
    });
  }

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

boot().catch(async (err) => {
  console.error('[brainbow-api] fatal startup error:', err);
  await closePool().catch(() => {});
  process.exit(1);
});

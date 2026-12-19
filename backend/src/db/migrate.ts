import 'dotenv/config';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { closePool, pool, withTransaction } from './pool.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
// Works both when run from src/db/migrate.ts (tsx) and dist/db/migrate.js (node)
const MIGRATIONS_DIR = path.resolve(__dirname, '../../db/migrations');

export interface MigrationReport {
  applied: string[];
  skipped: string[];
}

export async function runMigrations(): Promise<MigrationReport> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version text PRIMARY KEY,
      applied_at timestamptz NOT NULL DEFAULT now()
    )
  `);

  const appliedRes = await pool.query<{ version: string }>(
    `SELECT version FROM schema_migrations ORDER BY version ASC`,
  );
  const alreadyApplied = new Set(appliedRes.rows.map((r) => r.version));

  const entries = await readdir(MIGRATIONS_DIR);
  const sqlFiles = entries.filter((f) => f.endsWith('.sql')).sort();

  const applied: string[] = [];
  const skipped: string[] = [];

  for (const filename of sqlFiles) {
    if (alreadyApplied.has(filename)) {
      skipped.push(filename);
      continue;
    }

    const fullPath = path.join(MIGRATIONS_DIR, filename);
    const sql = await readFile(fullPath, 'utf8');

    await withTransaction(async (client) => {
      await client.query(sql);
      await client.query(
        `INSERT INTO schema_migrations (version) VALUES ($1) ON CONFLICT (version) DO NOTHING`,
        [filename],
      );
    });

    applied.push(filename);
  }

  return { applied, skipped };
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);

if (isDirectRun) {
  runMigrations()
    .then((report) => {
      console.log(
        `[db:migrate] applied=${report.applied.length} (${report.applied.join(', ') || 'none'}) skipped=${report.skipped.length} (${report.skipped.join(', ') || 'none'})`,
      );
      return closePool();
    })
    .catch(async (err) => {
      console.error('[db:migrate] Migration failed:', err);
      await closePool().catch(() => {});
      process.exit(1);
    });
}

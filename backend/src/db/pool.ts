import 'dotenv/config';
import pg, { Pool, type PoolClient, type QueryResult, type QueryResultRow } from 'pg';

// Keep PostgreSQL DATE (OID 1082) as exact 'YYYY-MM-DD' strings to prevent timezone shift.
pg.types.setTypeParser(1082, (val: string) => val);

function normalizeDatabaseUrl(rawUrl: string): { url: string; isLocal: boolean } {
  const isLocal = rawUrl.includes('localhost') || rawUrl.includes('127.0.0.1');
  if (isLocal) {
    return { url: rawUrl, isLocal: true };
  }

  try {
    const parsed = new URL(rawUrl);
    const sslmode = parsed.searchParams.get('sslmode');
    // Upgrade legacy 'require' to 'verify-full' to enforce full TLS verification and avoid pg v9 warnings.
    if (sslmode === 'require' || sslmode === 'prefer' || sslmode === 'verify-ca') {
      parsed.searchParams.set('sslmode', 'verify-full');
    }
    return { url: parsed.toString(), isLocal: false };
  } catch {
    return { url: rawUrl, isLocal: false };
  }
}

const rawConnectionString = process.env.DATABASE_URL?.trim();

if (!rawConnectionString) {
  throw new Error('DATABASE_URL environment variable is required');
}

const { url: connectionString, isLocal: isLocalDb } = normalizeDatabaseUrl(rawConnectionString);

const maxConnections = Number(process.env.DB_POOL_MAX || 10);
const statementTimeoutMs = Number(process.env.DB_STATEMENT_TIMEOUT_MS || 10_000);

export const pool = new Pool({
  connectionString,
  ssl: isLocalDb ? false : { rejectUnauthorized: true },
  max: Number.isFinite(maxConnections) && maxConnections > 0 ? maxConnections : 10,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 10_000,
  statement_timeout: Number.isFinite(statementTimeoutMs) ? statementTimeoutMs : 10_000,
});

pool.on('error', (err) => {
  console.error('[db] Unexpected idle client error:', err.message);
});

export function getPoolStats(): { total: number; idle: number; waiting: number } {
  return {
    total: pool.totalCount,
    idle: pool.idleCount,
    waiting: pool.waitingCount,
  };
}

export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: readonly unknown[],
): Promise<QueryResult<T>> {
  return pool.query<T>(text, params as unknown[] | undefined);
}

export async function withTransaction<T>(
  fn: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch {
      // ignore rollback errors after connection drop
    }
    throw err;
  } finally {
    client.release();
  }
}

export async function closePool(): Promise<void> {
  await pool.end();
}

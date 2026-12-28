import 'dotenv/config';
import pg from 'pg';

const { Pool } = pg;

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  console.warn(
    'Warning: DATABASE_URL is not set. Set it in .env before running database queries.'
  );
}

/**
 * Single shared PostgreSQL connection pool for the entire application.
 * Never hardcode credentials — always read DATABASE_URL from environment.
 */
export const pool = new Pool({
  connectionString,
  max: Number(process.env.PG_POOL_MAX) || 10,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000,
});

pool.on('error', (err) => {
  console.error('Unexpected PostgreSQL pool error:', err.message);
});

let closingPromise = null;

/**
 * Gracefully drains and closes the shared connection pool.
 * Safe to call multiple times (idempotent).
 */
export function closePool() {
  if (!closingPromise) {
    closingPromise = pool.end();
  }
  return closingPromise;
}

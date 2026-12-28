import { pool } from '../db/pool.js';

/**
 * Bonus (+0.5): PostgreSQL-backed persistent cache for external API responses.
 * Survives server restarts unlike an in-memory Map alone.
 */
export function createApiCacheRepository(db = pool) {
  return {
    async get(key, ttlMs) {
      const result = await db.query(
        `SELECT payload, fetched_at
         FROM api_cache
         WHERE key = $1`,
        [key]
      );
      const row = result.rows[0];
      if (!row) return null;

      const fetchedAtMs = new Date(row.fetched_at).getTime();
      if (Date.now() - fetchedAtMs > ttlMs) {
        return null;
      }

      return {
        payload: row.payload,
        fetchedAt: new Date(row.fetched_at).toISOString(),
      };
    },

    async set(key, payload) {
      await db.query(
        `INSERT INTO api_cache (key, payload, fetched_at)
         VALUES ($1, $2::jsonb, now())
         ON CONFLICT (key)
         DO UPDATE SET payload = EXCLUDED.payload, fetched_at = now()`,
        [key, JSON.stringify(payload)]
      );
    },
  };
}

export const apiCacheRepository = createApiCacheRepository();

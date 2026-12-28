import { pool } from '../db/pool.js';

function mapMemberRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    membershipTier: row.membership_tier,
    phone: row.phone || '',
    createdAt:
      row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
  };
}

export function createMembersRepository(db = pool) {
  return {
    async findAll() {
      const result = await db.query(
        `SELECT id, full_name, email, membership_tier, phone, created_at
         FROM members
         ORDER BY created_at ASC`
      );
      return result.rows.map(mapMemberRow);
    },

    async findById(id) {
      const result = await db.query(
        `SELECT id, full_name, email, membership_tier, phone, created_at
         FROM members
         WHERE id = $1`,
        [id]
      );
      return mapMemberRow(result.rows[0] || null);
    },
  };
}

export const membersRepository = createMembersRepository();

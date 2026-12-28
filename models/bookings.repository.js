import { pool } from '../db/pool.js';
import { TIER_DISCOUNTS } from '../lib/booking-schema.js';
import { ConflictError, NotFoundError, ValidationError } from '../services/errors.js';

function mapBookingRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    roomId: row.room_id,
    memberId: row.member_id,
    memberName: row.member_full_name ?? undefined,
    memberEmail: row.member_email ?? undefined,
    membershipTier: row.member_tier ?? undefined,
    startTime:
      row.start_time instanceof Date ? row.start_time.toISOString() : row.start_time,
    endTime: row.end_time instanceof Date ? row.end_time.toISOString() : row.end_time,
    attendees: Number(row.attendees),
    totalCost: Number(row.total_cost),
    status: row.status,
    notes: row.notes || '',
    createdAt:
      row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
  };
}

export function createBookingsRepository(db = pool) {
  return {
    async findByRoomId(roomId, status = '') {
      const params = [roomId];
      let statusSql = '';
      if (status !== '') {
        params.push(status);
        statusSql = `AND b.status = $${params.length}`;
      }

      const result = await db.query(
        `SELECT b.id, b.room_id, b.member_id, b.start_time, b.end_time,
                b.attendees, b.total_cost, b.status, b.notes, b.created_at,
                m.full_name AS member_full_name, m.email AS member_email,
                m.membership_tier AS member_tier
         FROM bookings b
         INNER JOIN members m ON m.id = b.member_id
         WHERE b.room_id = $1 ${statusSql}
         ORDER BY b.start_time DESC`,
        params
      );

      return result.rows.map(mapBookingRow);
    },

    /**
     * Transactional domain operation (R6):
     * Changes TWO tables atomically inside BEGIN / COMMIT / ROLLBACK:
     *   1. INSERT into `bookings`
     *   2. UPDATE `rooms` SET status = 'occupied', updated_at = now()
     * Locks the parent room row with SELECT ... FOR UPDATE to prevent race conditions.
     */
    async createBookingTransaction({ roomId, memberId, startTime, endTime, attendees, notes = '' }) {
      const client = await db.connect();
      try {
        await client.query('BEGIN');

        // 1. Lock the parent room row
        const roomResult = await client.query(
          `SELECT id, name, capacity, hourly_rate, status
           FROM rooms
           WHERE id = $1
           FOR UPDATE`,
          [roomId]
        );

        const room = roomResult.rows[0];
        if (!room) {
          throw new NotFoundError(`Room with id "${roomId}" was not found.`);
        }

        if (room.status === 'maintenance') {
          throw new ConflictError(`Room "${room.name}" is currently under maintenance.`);
        }

        if (attendees > Number(room.capacity)) {
          throw new ValidationError('Booking attendees exceed room capacity.', {
            attendees: `Room "${room.name}" supports at most ${room.capacity} attendees.`,
          });
        }

        // 2. Verify member exists and fetch discount tier
        const memberResult = await client.query(
          `SELECT id, full_name, email, membership_tier
           FROM members
           WHERE id = $1`,
          [memberId]
        );

        const member = memberResult.rows[0];
        if (!member) {
          throw new NotFoundError(`Member with id "${memberId}" was not found.`);
        }

        // 3. Check for overlapping confirmed bookings on this room
        const overlapResult = await client.query(
          `SELECT id
           FROM bookings
           WHERE room_id = $1
             AND status = 'confirmed'
             AND end_time > $2
             AND start_time < $3
           LIMIT 1`,
          [roomId, startTime, endTime]
        );

        if (overlapResult.rows.length > 0) {
          throw new ConflictError(
            `Room "${room.name}" already has a confirmed booking overlapping this time range.`
          );
        }

        // 4. Calculate total cost on the server
        const durationHours =
          (new Date(endTime).getTime() - new Date(startTime).getTime()) / (1000 * 60 * 60);
        const discount = TIER_DISCOUNTS[member.membership_tier] ?? 0;
        const rawCost = Number(room.hourly_rate) * durationHours * (1 - discount);
        const totalCost = Math.round(rawCost * 100) / 100;

        // 5. Insert booking row (first table write)
        const insertResult = await client.query(
          `INSERT INTO bookings (room_id, member_id, start_time, end_time, attendees, total_cost, status, notes)
           VALUES ($1, $2, $3, $4, $5, $6, 'confirmed', $7)
           RETURNING id, room_id, member_id, start_time, end_time, attendees, total_cost, status, notes, created_at`,
          [roomId, memberId, startTime, endTime, attendees, totalCost, notes]
        );

        // 6. Update parent room status (second table write)
        await client.query(
          `UPDATE rooms
           SET status = 'occupied', updated_at = now()
           WHERE id = $1`,
          [roomId]
        );

        await client.query('COMMIT');

        const created = insertResult.rows[0];
        return mapBookingRow({
          ...created,
          member_full_name: member.full_name,
          member_email: member.email,
          member_tier: member.membership_tier,
        });
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    },
  };
}

export const bookingsRepository = createBookingsRepository();

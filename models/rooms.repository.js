import { pool } from '../db/pool.js';

/**
 * Strict whitelist mapping API sort field names to SQL column identifiers.
 * ORDER BY cannot use $1 parameter placeholders for identifiers.
 */
const SORT_COLUMN_MAP = Object.freeze({
  name: 'name',
  hourlyRate: 'hourly_rate',
  capacity: 'capacity',
  floor: 'floor',
  availableFrom: 'available_from',
  createdAt: 'created_at',
});

const ORDER_DIRECTION_MAP = Object.freeze({
  asc: 'ASC',
  desc: 'DESC',
});

/**
 * Maps a PostgreSQL `rooms` row (snake_case) to the application domain object (camelCase).
 * Keeping camelCase preserves full compatibility with A2 controllers, services, and EJS views.
 */
function mapRoomRow(row) {
  if (!row) return null;
  const availableFrom =
    row.available_from instanceof Date
      ? row.available_from.toISOString().slice(0, 10)
      : String(row.available_from ?? '').slice(0, 10);

  return {
    id: row.id,
    roomNumber: row.room_number,
    name: row.name,
    roomType: row.room_type,
    status: row.status,
    capacity: Number(row.capacity),
    hourlyRate: Number(row.hourly_rate),
    floor: Number(row.floor),
    availableFrom,
    city: row.city || 'Astana',
    amenities: row.amenities || '',
    description: row.description || '',
    createdAt:
      row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
    updatedAt:
      row.updated_at instanceof Date ? row.updated_at.toISOString() : row.updated_at,
  };
}

/**
 * PostgreSQL repository for `rooms`.
 * Every user value is bound as a parameterized placeholder ($1, $2, ...).
 */
export function createRoomsRepository(db = pool) {
  return {
    async findAll({ q = '', roomType = '', sort = 'createdAt', order = 'desc', limit, offset } = {}) {
      const conditions = [];
      const params = [];

      if (q !== '') {
        params.push(`%${q}%`);
        const p = `$${params.length}`;
        conditions.push(
          `(room_number ILIKE ${p} OR name ILIKE ${p} OR amenities ILIKE ${p} OR description ILIKE ${p} OR city ILIKE ${p})`
        );
      }

      if (roomType !== '') {
        params.push(roomType);
        conditions.push(`room_type = $${params.length}`);
      }

      const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
      const sortColumn = SORT_COLUMN_MAP[sort] || 'created_at';
      const direction = ORDER_DIRECTION_MAP[order] || 'DESC';

      const countResult = await db.query(
        `SELECT COUNT(*)::int AS total FROM rooms ${whereSql}`,
        params
      );
      const total = countResult.rows[0].total;

      let paginationSql = '';
      const dataParams = [...params];
      if (limit !== undefined && offset !== undefined) {
        dataParams.push(limit);
        const limitPlaceholder = `$${dataParams.length}`;
        dataParams.push(offset);
        const offsetPlaceholder = `$${dataParams.length}`;
        paginationSql = `LIMIT ${limitPlaceholder} OFFSET ${offsetPlaceholder}`;
      }

      const dataResult = await db.query(
        `SELECT id, room_number, name, room_type, status, capacity, hourly_rate, floor,
                available_from, city, amenities, description, created_at, updated_at
         FROM rooms
         ${whereSql}
         ORDER BY ${sortColumn} ${direction}, id ASC
         ${paginationSql}`,
        dataParams
      );

      return {
        items: dataResult.rows.map(mapRoomRow),
        total,
      };
    },

    async findById(id) {
      const result = await db.query(
        `SELECT id, room_number, name, room_type, status, capacity, hourly_rate, floor,
                available_from, city, amenities, description, created_at, updated_at
         FROM rooms
         WHERE id = $1`,
        [id]
      );
      return mapRoomRow(result.rows[0] || null);
    },

    /**
     * Fetches a room together with its related bookings and member details
     * in ONE single JOIN query (no N+1 loop).
     */
    async findByIdWithBookings(id) {
      const result = await db.query(
        `SELECT r.id, r.room_number, r.name, r.room_type, r.status, r.capacity, r.hourly_rate,
                r.floor, r.available_from, r.city, r.amenities, r.description,
                r.created_at, r.updated_at,
                b.id AS booking_id, b.member_id AS booking_member_id,
                b.start_time AS booking_start_time, b.end_time AS booking_end_time,
                b.attendees AS booking_attendees, b.total_cost AS booking_total_cost,
                b.status AS booking_status, b.notes AS booking_notes,
                b.created_at AS booking_created_at,
                m.full_name AS member_full_name, m.email AS member_email,
                m.membership_tier AS member_tier
         FROM rooms r
         LEFT JOIN bookings b ON b.room_id = r.id
         LEFT JOIN members m ON m.id = b.member_id
         WHERE r.id = $1
         ORDER BY b.start_time DESC NULLS LAST`,
        [id]
      );

      if (result.rows.length === 0) {
        return null;
      }

      const room = mapRoomRow(result.rows[0]);
      const bookings = result.rows
        .filter((row) => row.booking_id !== null)
        .map((row) => ({
          id: row.booking_id,
          roomId: row.id,
          memberId: row.booking_member_id,
          memberName: row.member_full_name,
          memberEmail: row.member_email,
          membershipTier: row.member_tier,
          startTime:
            row.booking_start_time instanceof Date
              ? row.booking_start_time.toISOString()
              : row.booking_start_time,
          endTime:
            row.booking_end_time instanceof Date
              ? row.booking_end_time.toISOString()
              : row.booking_end_time,
          attendees: Number(row.booking_attendees),
          totalCost: Number(row.booking_total_cost),
          status: row.booking_status,
          notes: row.booking_notes || '',
          createdAt:
            row.booking_created_at instanceof Date
              ? row.booking_created_at.toISOString()
              : row.booking_created_at,
        }));

      return { ...room, bookings };
    },

    async findByRoomNumber(roomNumber) {
      const result = await db.query(
        `SELECT id, room_number, name, room_type, status, capacity, hourly_rate, floor,
                available_from, city, amenities, description, created_at, updated_at
         FROM rooms
         WHERE lower(room_number) = lower($1)
         LIMIT 1`,
        [roomNumber]
      );
      return mapRoomRow(result.rows[0] || null);
    },

    async create(newRoom) {
      const result = await db.query(
        `INSERT INTO rooms (
           room_number, name, room_type, status, capacity, hourly_rate, floor,
           available_from, city, amenities, description
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
         RETURNING id, room_number, name, room_type, status, capacity, hourly_rate, floor,
                   available_from, city, amenities, description, created_at, updated_at`,
        [
          newRoom.roomNumber,
          newRoom.name,
          newRoom.roomType,
          newRoom.status,
          newRoom.capacity,
          newRoom.hourlyRate,
          newRoom.floor,
          newRoom.availableFrom,
          newRoom.city || 'Astana',
          newRoom.amenities || '',
          newRoom.description || '',
        ]
      );
      return mapRoomRow(result.rows[0]);
    },

    async update(id, updatedRoom) {
      const result = await db.query(
        `UPDATE rooms
         SET room_number = $1,
             name = $2,
             room_type = $3,
             status = $4,
             capacity = $5,
             hourly_rate = $6,
             floor = $7,
             available_from = $8,
             city = $9,
             amenities = $10,
             description = $11,
             updated_at = now()
         WHERE id = $12
         RETURNING id, room_number, name, room_type, status, capacity, hourly_rate, floor,
                   available_from, city, amenities, description, created_at, updated_at`,
        [
          updatedRoom.roomNumber,
          updatedRoom.name,
          updatedRoom.roomType,
          updatedRoom.status,
          updatedRoom.capacity,
          updatedRoom.hourlyRate,
          updatedRoom.floor,
          updatedRoom.availableFrom,
          updatedRoom.city || 'Astana',
          updatedRoom.amenities || '',
          updatedRoom.description || '',
          id,
        ]
      );
      return mapRoomRow(result.rows[0] || null);
    },

    async remove(id) {
      const result = await db.query(
        `DELETE FROM rooms
         WHERE id = $1
         RETURNING id, room_number, name, room_type, status, capacity, hourly_rate, floor,
                   available_from, city, amenities, description, created_at, updated_at`,
        [id]
      );
      return mapRoomRow(result.rows[0] || null);
    },
  };
}

export const roomsRepository = createRoomsRepository();

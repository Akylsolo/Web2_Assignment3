import { pool } from '../db/pool.js';

export function createReportsRepository(db = pool) {
  return {
    /**
     * R7 Report Query: revenue and booking metrics per room.
     * Uses LEFT JOIN so rooms with 0 bookings still appear in the summary,
     * GROUP BY room columns, and aggregates COUNT, SUM, and AVG.
     */
    async getRoomRevenueReport({ from = '', to = '' } = {}) {
      const joinFilters = [`b.status <> 'cancelled'`];
      const params = [];

      if (from !== '') {
        params.push(from);
        joinFilters.push(`b.start_time >= $${params.length}::date`);
      }

      if (to !== '') {
        params.push(to);
        joinFilters.push(`b.start_time < ($${params.length}::date + interval '1 day')`);
      }

      const result = await db.query(
        `SELECT r.id AS room_id,
                r.room_number,
                r.name AS room_name,
                r.room_type,
                r.city,
                COUNT(b.id)::int AS booking_count,
                COALESCE(SUM(b.total_cost), 0)::numeric(12, 2) AS total_revenue,
                COALESCE(ROUND(AVG(b.total_cost), 2), 0)::numeric(12, 2) AS average_booking_cost,
                COALESCE(SUM(b.attendees), 0)::int AS total_attendees
         FROM rooms r
         LEFT JOIN bookings b
           ON b.room_id = r.id
          AND ${joinFilters.join(' AND ')}
         GROUP BY r.id, r.room_number, r.name, r.room_type, r.city
         ORDER BY total_revenue DESC, r.room_number ASC`,
        params
      );

      return result.rows.map((row) => ({
        roomId: row.room_id,
        roomNumber: row.room_number,
        roomName: row.room_name,
        roomType: row.room_type,
        city: row.city,
        bookingCount: Number(row.booking_count),
        totalRevenue: Number(row.total_revenue),
        averageBookingCost: Number(row.average_booking_cost),
        totalAttendees: Number(row.total_attendees),
      }));
    },
  };
}

export const reportsRepository = createReportsRepository();

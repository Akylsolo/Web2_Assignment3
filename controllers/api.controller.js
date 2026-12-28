import { bookingsService } from '../services/bookings.service.js';
import { membersRepository } from '../models/members.repository.js';
import { reportsService } from '../services/reports.service.js';
import { roomsService } from '../services/rooms.service.js';
import { weatherClient } from '../services/weather.client.js';

/**
 * GET /api/rooms
 * Returns { data: [...], meta: { page, limit, total } }
 */
export async function listRoomsApi(req, res) {
  const result = await roomsService.listRooms(req.query);
  res.json({
    data: result.items,
    meta: {
      page: result.page,
      limit: result.limit,
      total: result.total,
    },
  });
}

/**
 * GET /api/rooms/:id
 * Returns the room together with its related bookings (single JOIN query).
 * Supports ?include=external to enrich with server-side weather data.
 */
export async function showRoomApi(req, res) {
  const room = await roomsService.getRoomByIdWithBookings(req.params.id);
  if (req.query.include === 'external') {
    const external = await weatherClient.getWeatherByCity(room.city || 'Astana');
    res.json({ ...room, external });
    return;
  }
  res.json(room);
}

/**
 * POST /api/rooms
 * Returns 201 Created with Location header.
 */
export async function createRoomApi(req, res) {
  const created = await roomsService.createRoom(req.validatedBody);
  res.status(201).set('Location', `/api/rooms/${created.id}`).json(created);
}

/**
 * PUT /api/rooms/:id
 * Returns 200 OK with updated room.
 */
export async function updateRoomApi(req, res) {
  const updated = await roomsService.updateRoom(req.params.id, req.validatedBody);
  res.json(updated);
}

/**
 * DELETE /api/rooms/:id
 * Returns 204 No Content (or 409 Conflict if related bookings exist).
 */
export async function deleteRoomApi(req, res) {
  await roomsService.deleteRoom(req.params.id);
  res.status(204).send();
}

/**
 * GET /api/rooms/:id/bookings
 * Supports optional ?status= filter.
 */
export async function listRoomBookingsApi(req, res) {
  const bookings = await bookingsService.listRoomBookings(req.params.id, req.query);
  res.json(bookings);
}

/**
 * POST /api/rooms/:id/bookings
 * Creates a booking and updates room status inside a single PostgreSQL transaction (R6).
 */
export async function createRoomBookingApi(req, res) {
  const created = await bookingsService.createBooking(req.params.id, req.validatedBody);
  res.status(201).json(created);
}

/**
 * GET /api/members
 */
export async function listMembersApi(_req, res) {
  const members = await membersRepository.findAll();
  res.json(members);
}

/**
 * GET /api/reports/room-revenue
 * JOIN + GROUP BY + COUNT/SUM/AVG report with optional ?from=&to= date range (R7).
 */
export async function roomRevenueReportApi(req, res) {
  const rows = await reportsService.getRoomRevenueReport(req.query);
  res.json(rows);
}

/**
 * GET /api/external/weather?city=Astana
 * Server-side Open-Meteo integration with timeout, error mapping, and caching (R8).
 */
export async function externalWeatherApi(req, res) {
  const weather = await weatherClient.getWeatherByCity(req.query.city);
  res.json(weather);
}

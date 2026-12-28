import { Router } from 'express';
import {
  createRoomApi,
  createRoomBookingApi,
  deleteRoomApi,
  externalWeatherApi,
  listMembersApi,
  listRoomBookingsApi,
  listRoomsApi,
  roomRevenueReportApi,
  showRoomApi,
  updateRoomApi,
} from '../controllers/api.controller.js';
import { calculateApi } from '../controllers/calculator.controller.js';
import { bookingSchema } from '../lib/booking-schema.js';
import { roomSchema } from '../lib/room-schema.js';
import { validate } from '../middlewares/validate.js';

const router = Router();

// Rooms CRUD (R5)
router.get('/rooms', listRoomsApi);
router.post('/rooms', validate(roomSchema), createRoomApi);
router.get('/rooms/:id', showRoomApi);
router.put('/rooms/:id', validate(roomSchema), updateRoomApi);
router.delete('/rooms/:id', deleteRoomApi);

// Related child resource: bookings (R5 + R6 transaction)
router.get('/rooms/:id/bookings', listRoomBookingsApi);
router.post('/rooms/:id/bookings', validate(bookingSchema), createRoomBookingApi);

// Members helper endpoint
router.get('/members', listMembersApi);

// Report query (R7)
router.get('/reports/room-revenue', roomRevenueReportApi);

// External API integration (R8)
router.get('/external/weather', externalWeatherApi);

// Assignment 1 calculator endpoint (kept working)
router.get('/calculate', calculateApi);

export default router;

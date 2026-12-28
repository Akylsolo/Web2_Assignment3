import { BOOKING_STATUSES } from '../lib/booking-schema.js';
import { bookingsRepository } from '../models/bookings.repository.js';
import { roomsRepository } from '../models/rooms.repository.js';
import { NotFoundError, ValidationError } from './errors.js';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function createBookingsService(
  bookingsRepo = bookingsRepository,
  roomsRepo = roomsRepository
) {
  return {
    async listRoomBookings(roomId, query = {}) {
      const status = typeof query.status === 'string' ? query.status.trim() : '';
      if (status !== '' && !BOOKING_STATUSES.includes(status)) {
        throw new ValidationError('Invalid booking status filter.', {
          status: `Allowed values: ${BOOKING_STATUSES.join(', ')}.`,
        });
      }

      const room = await roomsRepo.findById(roomId);
      if (!room) {
        throw new NotFoundError(`Room with id "${roomId}" was not found.`);
      }

      return bookingsRepo.findByRoomId(roomId, status);
    },

    async createBooking(roomId, payload) {
      const errors = {};

      if (!UUID_PATTERN.test(payload.memberId)) {
        errors.memberId = 'Member ID must be a valid UUID.';
      }

      const start = new Date(payload.startTime);
      const end = new Date(payload.endTime);

      if (Number.isNaN(start.getTime())) {
        errors.startTime = 'Start Time must be a valid ISO timestamp.';
      }
      if (Number.isNaN(end.getTime())) {
        errors.endTime = 'End Time must be a valid ISO timestamp.';
      }
      if (!errors.startTime && !errors.endTime && end <= start) {
        errors.endTime = 'End Time must be strictly after Start Time.';
      }

      if (Object.keys(errors).length > 0) {
        throw new ValidationError('Invalid booking data.', errors);
      }

      return bookingsRepo.createBookingTransaction({
        roomId,
        memberId: payload.memberId,
        startTime: start.toISOString(),
        endTime: end.toISOString(),
        attendees: payload.attendees,
        notes: (payload.notes || '').trim(),
      });
    },
  };
}

export const bookingsService = createBookingsService();

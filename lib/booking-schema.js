export const BOOKING_STATUSES = Object.freeze(['confirmed', 'cancelled', 'completed']);

export const MEMBERSHIP_TIERS = Object.freeze(['guest', 'standard', 'premium', 'corporate']);

export const TIER_DISCOUNTS = Object.freeze({
  guest: 0,
  standard: 0,
  premium: 0.15,
  corporate: 0.2,
});

/**
 * Validation schema for creating a booking on POST /api/rooms/:id/bookings.
 */
export const bookingSchema = Object.freeze({
  memberId: {
    label: 'Member ID',
    type: 'string',
    required: true,
    min: 36,
    max: 36,
  },
  startTime: {
    label: 'Start Time',
    type: 'string',
    required: true,
    min: 16,
    max: 40,
  },
  endTime: {
    label: 'End Time',
    type: 'string',
    required: true,
    min: 16,
    max: 40,
  },
  attendees: {
    label: 'Attendees',
    type: 'integer',
    required: true,
    min: 1,
    max: 200,
  },
  notes: {
    label: 'Notes',
    type: 'string',
    required: false,
    max: 300,
  },
});

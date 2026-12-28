import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createBookingsRepository } from '../models/bookings.repository.js';
import { createBookingsService } from '../services/bookings.service.js';
import { ConflictError, ValidationError } from '../services/errors.js';

describe('bookings transaction and service', () => {
  it('rolls back the transaction when the second write (UPDATE rooms) fails', async () => {
    const executed = [];
    let released = false;

    const fakeClient = {
      async query(sql) {
        const text = sql.trim().toUpperCase();
        executed.push(text.split(/\s+/)[0]);

        if (text.startsWith('BEGIN')) return { rows: [] };
        if (text.startsWith('SELECT ID, NAME, CAPACITY')) {
          return {
            rows: [{ id: 'r1', name: 'Test Room', capacity: 8, hourly_rate: 5000, status: 'available' }],
          };
        }
        if (text.startsWith('SELECT ID, FULL_NAME')) {
          return {
            rows: [{ id: 'm1', full_name: 'Muratbek Akyl', email: 'm@example.edu', membership_tier: 'premium' }],
          };
        }
        if (text.startsWith('SELECT ID FROM BOOKINGS')) {
          return { rows: [] };
        }
        if (text.startsWith('INSERT INTO BOOKINGS')) {
          return {
            rows: [{
              id: 'b1',
              room_id: 'r1',
              member_id: 'm1',
              start_time: '2026-12-20T10:00:00.000Z',
              end_time: '2026-12-20T12:00:00.000Z',
              attendees: 2,
              total_cost: 8500,
              status: 'confirmed',
              notes: '',
              created_at: new Date(),
            }],
          };
        }
        if (text.startsWith('UPDATE ROOMS')) {
          throw new Error('Simulated failure on second table update');
        }
        if (text.startsWith('ROLLBACK')) return { rows: [] };
        return { rows: [] };
      },
      release() {
        released = true;
      },
    };

    const fakePool = {
      async connect() {
        return fakeClient;
      },
    };

    const repo = createBookingsRepository(fakePool);
    await assert.rejects(
      () =>
        repo.createBookingTransaction({
          roomId: 'r1',
          memberId: 'm1',
          startTime: '2026-12-20T10:00:00.000Z',
          endTime: '2026-12-20T12:00:00.000Z',
          attendees: 2,
        }),
      /Simulated failure/
    );

    assert.ok(executed.includes('BEGIN'));
    assert.ok(executed.includes('ROLLBACK'));
    assert.ok(!executed.includes('COMMIT'));
    assert.equal(released, true);
  });

  it('rejects invalid memberId UUID and endTime <= startTime in service', async () => {
    const service = createBookingsService({}, {});
    await assert.rejects(
      () =>
        service.createBooking('21000000-0000-4000-8000-000000000001', {
          memberId: 'bad-id',
          startTime: '2026-12-20T12:00:00Z',
          endTime: '2026-12-20T10:00:00Z',
          attendees: 2,
        }),
      ValidationError
    );
  });

  it('rejects overlapping confirmed booking with 409 ConflictError', async () => {
    const fakeClient = {
      async query(sql) {
        const text = sql.trim().toUpperCase();
        if (text.startsWith('SELECT ID, NAME, CAPACITY')) {
          return {
            rows: [{ id: 'r1', name: 'Test Room', capacity: 8, hourly_rate: 5000, status: 'available' }],
          };
        }
        if (text.startsWith('SELECT ID, FULL_NAME')) {
          return {
            rows: [{ id: 'm1', full_name: 'Muratbek Akyl', email: 'm@example.edu', membership_tier: 'standard' }],
          };
        }
        if (text.startsWith('SELECT ID') && text.includes('FROM BOOKINGS')) {
          return { rows: [{ id: 'existing-booking' }] };
        }
        return { rows: [] };
      },
      release() {},
    };
    const repo = createBookingsRepository({ connect: async () => fakeClient });
    await assert.rejects(
      () =>
        repo.createBookingTransaction({
          roomId: 'r1',
          memberId: 'm1',
          startTime: '2026-12-20T10:00:00Z',
          endTime: '2026-12-20T12:00:00Z',
          attendees: 2,
        }),
      ConflictError
    );
  });
});

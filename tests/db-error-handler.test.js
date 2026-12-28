import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { errorHandler } from '../middlewares/error-handler.js';

function invokeErrorHandler(err, url = '/api/rooms') {
  let capturedStatus = null;
  let capturedBody = null;
  const req = { originalUrl: url, method: 'GET', path: url };
  const res = {
    status(code) {
      capturedStatus = code;
      return this;
    },
    json(body) {
      capturedBody = body;
      return this;
    },
    render(_view, data) {
      capturedBody = data;
      return this;
    },
  };
  errorHandler(err, req, res, () => {});
  return { status: capturedStatus, body: capturedBody };
}

describe('errorHandler PostgreSQL SQLSTATE mapping', () => {
  it('maps 23505 (unique_violation) to 409 without leaking raw DB message', () => {
    const err = Object.assign(new Error('duplicate key value violates unique constraint "uq_rooms_room_number"'), {
      code: '23505',
    });
    const { status, body } = invokeErrorHandler(err);
    assert.equal(status, 409);
    assert.equal(body.error, 'Conflict');
    assert.ok(!body.message.includes('uq_rooms_room_number'));
  });

  it('maps 23503 (foreign_key_violation on delete) to 409', () => {
    const err = Object.assign(
      new Error('update or delete on table "rooms" violates foreign key constraint "fk_bookings_room"'),
      { code: '23503' }
    );
    const { status, body } = invokeErrorHandler(err);
    assert.equal(status, 409);
    assert.equal(body.error, 'Conflict');
    assert.ok(!body.message.includes('fk_bookings_room'));
  });

  it('maps 23503 (foreign_key_violation on insert) to 400', () => {
    const err = Object.assign(
      new Error('insert violates foreign key constraint'),
      { code: '23503' }
    );
    const { status, body } = invokeErrorHandler(err);
    assert.equal(status, 400);
    assert.equal(body.error, 'ValidationError');
  });

  it('maps 23514 (check_violation) to 400 without leaking raw constraint name', () => {
    const err = Object.assign(
      new Error('new row for relation "rooms" violates check constraint "chk_rooms_hourly_rate"'),
      { code: '23514' }
    );
    const { status, body } = invokeErrorHandler(err);
    assert.equal(status, 400);
    assert.ok(!body.message.includes('chk_rooms_hourly_rate'));
  });

  it('maps 22P02 (invalid input syntax for UUID) to 400', () => {
    const err = Object.assign(
      new Error('invalid input syntax for type uuid: "not-a-uuid"'),
      { code: '22P02' }
    );
    const { status, body } = invokeErrorHandler(err);
    assert.equal(status, 400);
    assert.ok(!body.message.includes('not-a-uuid'));
  });
});

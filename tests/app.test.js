import assert from 'node:assert/strict';
import { after, describe, it } from 'node:test';
import request from 'supertest';
import app from '../app.js';
import { closePool } from '../db/pool.js';

const HAS_DB = Boolean(process.env.DATABASE_URL);

after(async () => {
  await closePool();
});

describe('HTTP routes without database dependency (Supertest)', () => {
  it('GET /about returns 200 HTML with Muratbek Akyl and SE 2523', async () => {
    const res = await request(app).get('/about');
    assert.equal(res.status, 200);
    assert.match(res.text, /Muratbek Akyl/);
    assert.match(res.text, /SE 2523/);
  });

  it('GET /api/calculate returns A1 calculation result and 400 JSON for invalid query', async () => {
    const okRes = await request(app).get(
      '/api/calculate?hourlyRate=5000&startTime=09:00&endTime=11:00&memberType=guest&equipment=none'
    );
    assert.equal(okRes.status, 200);
    assert.equal(okRes.body.result.total, 12000);

    const badRes = await request(app).get('/api/calculate?hourlyRate=-100');
    assert.equal(badRes.status, 400);
    assert.equal(badRes.body.error, 'ValidationError');
  });

  it('GET /api/rooms rejects invalid sort, order, or roomType with 400 JSON', async () => {
    const badSort = await request(app).get('/api/rooms?sort=hackField');
    assert.equal(badSort.status, 400);
    assert.equal(badSort.body.error, 'ValidationError');

    const badOrder = await request(app).get('/api/rooms?sort=name&order=sideways');
    assert.equal(badOrder.status, 400);

    const badType = await request(app).get('/api/rooms?roomType=villa');
    assert.equal(badType.status, 400);
  });

  it('GET /api/external/weather rejects invalid city input with 400 JSON', async () => {
    const res = await request(app).get('/api/external/weather?city=123');
    assert.equal(res.status, 400);
    assert.equal(res.body.error, 'ValidationError');
  });

  it('GET /api/reports/room-revenue rejects invalid date range with 400 JSON', async () => {
    const res = await request(app).get('/api/reports/room-revenue?from=2026-12-31&to=2026-01-01');
    assert.equal(res.status, 400);
    assert.equal(res.body.error, 'ValidationError');
  });

  it('POST /api/rooms rejects invalid body with 400 JSON', async () => {
    const res = await request(app).post('/api/rooms').send({ roomNumber: 'A', capacity: -2 });
    assert.equal(res.status, 400);
    assert.equal(res.body.error, 'ValidationError');
  });

  it('GET /nonexistent returns 404 HTML page', async () => {
    const res = await request(app).get('/nonexistent');
    assert.equal(res.status, 404);
    assert.match(res.text, /404/);
  });
});

describe('PostgreSQL-backed API endpoints (requires DATABASE_URL)', { skip: !HAS_DB }, () => {
  it('GET /api/rooms returns { data, meta } envelope', async () => {
    const res = await request(app).get('/api/rooms?page=1&limit=5');
    assert.equal(res.status, 200);
    assert.ok(Array.isArray(res.body.data));
    assert.equal(res.body.meta.page, 1);
    assert.equal(res.body.meta.limit, 5);
    assert.ok(res.body.meta.total >= 10);
  });

  it('GET /api/rooms/:id returns room with bookings array', async () => {
    const res = await request(app).get('/api/rooms/21000000-0000-4000-8000-000000000001');
    assert.equal(res.status, 200);
    assert.equal(res.body.roomNumber, 'A-101');
    assert.ok(Array.isArray(res.body.bookings));
  });

  it('GET /api/rooms/not-a-uuid returns 400 without leaking raw DB error', async () => {
    const res = await request(app).get('/api/rooms/not-a-uuid');
    assert.equal(res.status, 400);
  });

  it('GET /api/reports/room-revenue returns aggregated report rows', async () => {
    const res = await request(app).get('/api/reports/room-revenue');
    assert.equal(res.status, 200);
    assert.ok(Array.isArray(res.body) && res.body.length >= 10);
  });
});

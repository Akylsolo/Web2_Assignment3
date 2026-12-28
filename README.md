# Coworking and Meeting Rooms — API & PostgreSQL Integration

**Course:** Web Technologies 2 (Back End) — WT (B) 1208  
**Assignment:** Assignment 3 (API and Database Integration with PostgreSQL)  
**Student:** Muratbek Akyl  
**Group:** SE 2523  
**Variant:** 21 — Coworking and Meeting Rooms  

## Overview

This project upgrades Assignment 2 from JSON-file storage to **PostgreSQL** (`pg` / `node-postgres`) with **parameterized queries**, a **two-table ACID transaction**, a **`LEFT JOIN` + `GROUP BY` revenue report**, a **server-side Open-Meteo weather integration** (with timeout, status mapping, in-memory `Map` cache, and bonus persistent PostgreSQL `api_cache` table), and a complete **Postman collection**.

All existing A2 EJS views (`/`, `/rooms`, `/rooms/:id`, `/calculator`, `/about`) continue to work on top of PostgreSQL.

## Why `pg` (node-postgres) Instead of Sequelize?

We chose **`pg` with parameterized SQL queries** over Sequelize because:
1. Full visibility and control over exact SQL (`LEFT JOIN`, `GROUP BY`, `SELECT ... FOR UPDATE`, partial/composite constraints).
2. Zero ORM abstraction overhead — directly matches the lightweight architecture of A1 and A2.
3. Every user value is bound strictly via positional placeholders (`$1, $2, ...`), eliminating SQL injection while keeping query plans predictable.

## ER Diagram (R1)

`bookings` is the link table modeling the **M:N** relationship between `rooms` and `members` (`rooms` **1:N** `bookings`, `members` **1:N** `bookings`).

```mermaid
erDiagram
    rooms ||--o{ bookings : "has (1:N)"
    members ||--o{ bookings : "makes (1:N)"

    rooms {
        uuid id PK "DEFAULT gen_random_uuid()"
        varchar_20 room_number UK "NOT NULL"
        varchar_120 name "NOT NULL"
        varchar_20 room_type "CHECK (desk, pod, meeting, conference)"
        varchar_20 status "CHECK (available, occupied, maintenance)"
        integer capacity "CHECK (1..200)"
        numeric_10_2 hourly_rate "CHECK (500..500000)"
        integer floor "CHECK (1..50)"
        date available_from "NOT NULL"
        varchar_80 city "DEFAULT 'Astana'"
        varchar_200 amenities "DEFAULT ''"
        varchar_500 description "DEFAULT ''"
        timestamptz created_at "NOT NULL DEFAULT now()"
        timestamptz updated_at "NOT NULL DEFAULT now()"
    }

    members {
        uuid id PK "DEFAULT gen_random_uuid()"
        varchar_120 full_name "NOT NULL"
        varchar_160 email UK "NOT NULL"
        varchar_20 membership_tier "CHECK (guest, standard, premium, corporate)"
        varchar_40 phone "DEFAULT ''"
        timestamptz created_at "NOT NULL DEFAULT now()"
    }

    bookings {
        uuid id PK "DEFAULT gen_random_uuid()"
        uuid room_id FK "REFERENCES rooms(id) ON DELETE RESTRICT"
        uuid member_id FK "REFERENCES members(id) ON DELETE RESTRICT"
        timestamptz start_time "NOT NULL"
        timestamptz end_time "NOT NULL (CHECK > start_time)"
        integer attendees "CHECK (>= 1)"
        numeric_12_2 total_cost "CHECK (>= 0)"
        varchar_20 status "CHECK (confirmed, cancelled, completed)"
        varchar_300 notes "DEFAULT ''"
        timestamptz created_at "NOT NULL DEFAULT now()"
    }

    api_cache {
        text key PK "Bonus persistent cache"
        jsonb payload "NOT NULL"
        timestamptz fetched_at "NOT NULL DEFAULT now()"
    }
```

### `ON DELETE` Choices & Justification (R2)

| Foreign Key | Action | Justification |
| --- | --- | --- |
| `bookings.room_id → rooms.id` | **`ON DELETE RESTRICT`** | Prevents accidentally deleting a room that has booking/revenue history. The API returns `409 Conflict` when attempting to delete a referenced room. |
| `bookings.member_id → members.id` | **`ON DELETE RESTRICT`** | Preserves financial audit trails for past and active bookings so member records cannot be silently wiped. |

### Constraints & Indexes Summary

- **CHECK constraints (9 total, ≥ 3 required):** `room_type`, `status` (rooms), `capacity BETWEEN 1 AND 200`, `hourly_rate BETWEEN 500 AND 500000`, `floor BETWEEN 1 AND 50`, `membership_tier`, `end_time > start_time`, `attendees >= 1`, `total_cost >= 0`, `status` (bookings).
- **UNIQUE constraints:** `rooms.room_number`, `members.email`, `(room_id, member_id, start_time)` on `bookings`.
- **Indexes:** Every foreign key (`idx_bookings_room_id`, `idx_bookings_member_id`) plus search/filter columns (`idx_rooms_name_lower`, `idx_rooms_room_type`, `idx_rooms_status`, `idx_rooms_city_lower`, `idx_bookings_status`, `idx_bookings_start_time`, `idx_api_cache_fetched_at`).

## Setup & Running on a Clean Database (R2, R3)

1. Install dependencies:
   ```bash
   npm install
   ```
2. Create `.env` from `.env.example` and set your PostgreSQL `DATABASE_URL`:
   ```bash
   cp .env.example .env
   ```
3. Run schema creation and idempotent seed data (`10` rooms, `6` members including **Muratbek Akyl (SE 2523)**, `10` bookings):
   ```bash
   npm run db:setup
   ```
4. Start the server:
   ```bash
   npm start
   ```
   (For development auto-reload: `npm run dev`. Unit tests: `npm test`.)

The shared pool (`db/pool.js`) closes gracefully on `SIGINT` and `SIGTERM`.

## JSON API Endpoints (R5)

| Method | Path | Query / Body | Success | Errors |
| --- | --- | --- | --- | --- |
| `GET` | `/api/rooms` | `q`, `roomType`, `sort`, `order`, `page`, `limit` (≤ 50) | `200`, `{ data: [...], meta: { page, limit, total } }` | `400` |
| `GET` | `/api/rooms/:id` | optional `?include=external` | `200`, room with `bookings` array (single `LEFT JOIN` query) | `400`, `404` |
| `POST` | `/api/rooms` | JSON room body | `201`, created room + `Location: /api/rooms/<id>` | `400`, `409` |
| `PUT` | `/api/rooms/:id` | JSON room body | `200`, updated room | `400`, `404`, `409` |
| `DELETE` | `/api/rooms/:id` | — | `204` No Content | `400`, `404`, `409` (has bookings) |
| `GET` | `/api/rooms/:id/bookings` | optional `?status=` | `200`, array of bookings with member info | `400`, `404` |
| `POST` | `/api/rooms/:id/bookings` | `{ memberId, startTime, endTime, attendees, notes }` | `201`, created booking (transactional) | `400`, `404`, `409` |
| `GET` | `/api/members` | — | `200`, array of members | — |
| `GET` | `/api/reports/room-revenue` | optional `?from=YYYY-MM-DD&to=YYYY-MM-DD` | `200`, aggregated report rows | `400` |
| `GET` | `/api/external/weather` | `?city=Astana` | `200`, cleaned JSON (≤ 10 fields) | `400`, `404`, `502`, `504` |
| `GET` | `/api/calculate` | A1 calculator query params | `200`, cost breakdown | `400` |

## PostgreSQL Error Mapping (R4)

Raw database error messages are **logged only on the server** and never returned to clients (`middlewares/error-handler.js`):

| PostgreSQL Code | Meaning | HTTP Status |
| --- | --- | --- |
| `23505` | Unique violation | `409 Conflict` |
| `23503` | Foreign key violation | `409 Conflict` (on delete) / `400 Bad Request` (bad reference) |
| `23514` | Check constraint violation | `400 Bad Request` |
| `22P02` | Invalid input syntax (e.g. bad UUID) | `400 Bad Request` |

Column names for `ORDER BY` are mapped through a strict whitelist (`SORT_COLUMN_MAP` in `models/rooms.repository.js`) because PostgreSQL parameter placeholders (`$1`) cannot bind SQL identifiers.

## Transaction: Creating a Booking (R6)

`POST /api/rooms/:id/bookings` runs inside one `BEGIN` / `COMMIT` / `ROLLBACK` transaction (`models/bookings.repository.js`):
1. Locks the parent row with `SELECT ... FROM rooms WHERE id = $1 FOR UPDATE`.
2. Checks room existence (`404`), maintenance status (`409`), capacity (`400`), member existence (`404`), and overlapping confirmed bookings (`409`).
3. Computes `total_cost` server-side applying member tier discounts (`premium`: 15%, `corporate`: 20%).
4. **Write 1:** `INSERT INTO bookings ...`
5. **Write 2:** `UPDATE rooms SET status = 'occupied', updated_at = now() WHERE id = $1`
6. On any error, executes `ROLLBACK` so neither table is modified.

## Report Query SQL (R7)

`GET /api/reports/room-revenue?from=&to=` uses `LEFT JOIN` so rooms with zero bookings still appear in the summary, plus `GROUP BY` and `COUNT` / `SUM` / `AVG`:

```sql
SELECT r.id AS room_id,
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
 AND b.status <> 'cancelled'
 AND ($1::date IS NULL OR b.start_time >= $1::date)
 AND ($2::date IS NULL OR b.start_time < ($2::date + interval '1 day'))
GROUP BY r.id, r.room_number, r.name, r.room_type, r.city
ORDER BY total_revenue DESC, r.room_number ASC;
```

*(In code, the optional date predicates are appended dynamically with parameterized `$1`/`$2` placeholders.)*

## External API Integration — Open-Meteo (R8)

- **Client:** `services/weather.client.js` (server-side only; browser never calls Open-Meteo).
- **Base URLs & Timeout:** Configured via `.env` (`WEATHER_GEO_BASE_URL`, `WEATHER_FORECAST_BASE_URL`, `EXTERNAL_API_TIMEOUT_MS=5000`) using `AbortSignal.timeout(...)`.
- **Caching (R8.6 + Bonus):** Successful responses are cached for **10 minutes** (`EXTERNAL_API_CACHE_TTL_MS=600000`) in an in-memory `Map` AND persisted in PostgreSQL table **`api_cache`** (`key text PRIMARY KEY, payload jsonb, fetched_at timestamptz`) so the cache survives server restarts.
- **Error mapping:** invalid city → `400` (before calling API), city not found → `404`, upstream 5xx / invalid JSON / network error → `502 Bad Gateway`, timeout → `504 Gateway Timeout`.
- **Cleaned fields returned (≤ 10):** `city`, `country`, `temperatureC`, `temperatureF` *(computed on server)*, `windSpeedKmh`, `humidityPercent`, `weatherCode`, `comfortAdvice` *(computed on server)*, `fetchedAt`, `cached`.
- **Enrichment on read:** `GET /api/rooms/:id?include=external` attaches the weather object for the room's city; `/rooms/:id` renders a weather card when available.

## Postman Collection (R9)

Import both files from `postman/`:
- `postman/coworking-rooms.postman_collection.json`
- `postman/coworking-rooms.postman_environment.json` (`{{baseUrl}}` = `http://localhost:3000`)

Includes status & shape `pm.test` assertions on every endpoint, automatic `createdRoomId` chaining, and **7 negative tests** (`400` validation, `400` bad UUID, `404` missing UUID, `409` duplicate `roomNumber`, `409` delete referenced row, `400` invalid city, `502`/`504` upstream failure).

## Bonus Implemented

- **Persistent external API cache (+0.5):** PostgreSQL `api_cache` table (`key text PRIMARY KEY, payload jsonb, fetched_at timestamptz`) backing the in-memory `Map` cache so cached responses survive server restarts.

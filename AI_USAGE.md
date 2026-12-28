# AI Usage Declaration

- **Tools used:** Antigravity AI coding assistant
- **Parts assisted:**
  - Designing the Assignment 3 PostgreSQL schema (`db/schema.sql`), idempotent seed data (`db/seed.sql`), shared pool (`db/pool.js`), and setup runner (`db/setup.js`).
  - Replacing the A2 JSON repository with `pg` parameterized repositories (`models/rooms.repository.js`, `models/members.repository.js`, `models/bookings.repository.js`, `models/reports.repository.js`, `models/api-cache.repository.js`).
  - Implementing the transactional booking workflow (`BEGIN` / `SELECT ... FOR UPDATE` / `INSERT` / `UPDATE` / `COMMIT` / `ROLLBACK`).
  - Implementing the Open-Meteo external weather client (`services/weather.client.js`) with timeout, error mapping (`400`/`404`/`502`/`504`), in-memory `Map` cache, and PostgreSQL `api_cache` persistence.
  - Updating Express routes, controllers, error handler (PostgreSQL SQLSTATE mapping), Postman collection/environment, unit tests, and `README.md`.
- **What was kept unchanged from Assignments 1 & 2:**
  - `lib/calculator.js`, `lib/validate.js`, `lib/storage.js`, `middlewares/validate.js`, and existing EJS layout/styling.
- **Verification:**
  - Ran `node --test` unit test suites covering calculator, validator, external API client error mapping & caching, PostgreSQL SQLSTATE error mapping, and transaction rollback logic.
  - Verified author details strictly use `Muratbek Akyl` and `SE 2523`.

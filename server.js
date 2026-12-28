import 'dotenv/config';
import app from './app.js';
import { closePool } from './db/pool.js';

const PORT = Number(process.env.PORT) || 3000;

const server = app.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});

let shuttingDown = false;

async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`\nReceived ${signal}. Closing HTTP server and PostgreSQL pool...`);

  server.close(async () => {
    try {
      await closePool();
      console.log('PostgreSQL pool closed cleanly.');
      process.exit(0);
    } catch (err) {
      console.error('Error closing PostgreSQL pool:', err.message);
      process.exit(1);
    }
  });

  // Safety exit if open connections linger too long
  setTimeout(() => process.exit(1), 5000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

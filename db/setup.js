import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { closePool, pool } from './pool.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

async function runSqlFile(fileName) {
  const filePath = resolve(__dirname, fileName);
  const sql = await readFile(filePath, 'utf8');
  await pool.query(sql);
  console.log(`Executed db/${fileName}`);
}

async function setup() {
  try {
    if (!process.env.DATABASE_URL) {
      throw new Error('DATABASE_URL is required in .env to run db:setup.');
    }

    await runSqlFile('schema.sql');
    await runSqlFile('seed.sql');
    console.log('Database setup completed successfully.');
  } catch (err) {
    console.error('Database setup failed:', err.message);
    process.exitCode = 1;
  } finally {
    await closePool();
  }
}

setup();

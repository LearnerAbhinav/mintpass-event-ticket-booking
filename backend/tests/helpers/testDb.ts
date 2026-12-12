import { Pool } from 'pg';
import { createPool } from '../../src/db/pool.js';
import { runMigrations } from '../../src/db/migrate.js';
import { loadConfig } from '../../src/config/env.js';

let testPool: Pool | null = null;

export async function getTestPool(): Promise<Pool> {
  if (!testPool) {
    process.env.NODE_ENV = 'test';
    const config = loadConfig();
    testPool = createPool(config.testDatabaseUrl);
    await runMigrations(testPool);
  }
  return testPool;
}

export async function resetTestDatabase(pool: Pool): Promise<void> {
  await pool.query('TRUNCATE TABLE bookings, events, users RESTART IDENTITY CASCADE');
}

export async function closeTestPool(): Promise<void> {
  if (testPool) {
    await testPool.end();
    testPool = null;
  }
}

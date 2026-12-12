import path from 'node:path';
import { pathToFileURL } from 'node:url';
import bcrypt from 'bcryptjs';
import { Pool } from 'pg';
import { loadDatabaseConfig } from '../config/env.js';
import { createPool } from './pool.js';
import { runMigrations } from './migrate.js';

export interface SeedAdminInput {
  name: string;
  email: string;
  password: string;
}

/**
 * Idempotently creates or updates an admin account from supplied credentials,
 * ensuring the password is always stored as a salted bcrypt hash.
 */
export async function seedAdmin(
  pool: Pool,
  input: SeedAdminInput
): Promise<{ id: string; email: string; role: string }> {
  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  const password = input.password;

  if (!name) {
    throw new Error('ADMIN_NAME must not be empty.');
  }
  if (!email || !email.includes('@')) {
    throw new Error('ADMIN_EMAIL must be a valid email address.');
  }
  if (!password || password.length < 8) {
    throw new Error('ADMIN_PASSWORD must be at least 8 characters long.');
  }

  const passwordHash = await bcrypt.hash(password, 12);

  const result = await pool.query<{ id: string; email: string; role: string }>(
    `INSERT INTO users (name, email, password_hash, role)
     VALUES ($1, $2, $3, 'admin')
     ON CONFLICT (email)
     DO UPDATE SET
       name = EXCLUDED.name,
       password_hash = EXCLUDED.password_hash,
       role = 'admin'
     RETURNING id, email, role`,
    [name, email, passwordHash]
  );

  const admin = result.rows[0];
  if (!admin) {
    throw new Error('Failed to seed admin user.');
  }
  return admin;
}

const isEntryPoint =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isEntryPoint) {
  const { databaseUrl, migrationDatabaseUrl } = loadDatabaseConfig();
  const name = process.env.ADMIN_NAME ?? 'Event Admin';
  const email = process.env.ADMIN_EMAIL ?? '';
  const password = process.env.ADMIN_PASSWORD ?? '';

  if (!email || !password) {
    console.error(
      'Missing required environment variables: ADMIN_EMAIL and ADMIN_PASSWORD must be set.'
    );
    process.exit(1);
  }

  const pool = createPool(databaseUrl);
  const migrationPool =
    migrationDatabaseUrl !== databaseUrl ? createPool(migrationDatabaseUrl) : pool;

  runMigrations(migrationPool)
    .then(async () => {
      if (migrationPool !== pool) {
        await migrationPool.end();
      }
      return seedAdmin(pool, { name, email, password });
    })
    .then((admin) => {
      console.log(`Admin user ready: ${admin.email} (id: ${admin.id})`);
    })
    .catch((err) => {
      console.error('Admin seed failed:', err);
      process.exitCode = 1;
    })
    .finally(async () => {
      if (migrationPool !== pool && !migrationPool.ended) {
        await migrationPool.end();
      }
      await pool.end();
    });
}

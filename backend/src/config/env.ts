import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backendRoot = path.resolve(__dirname, '../..');
const repoRoot = path.resolve(backendRoot, '..');

// Load local env files in priority order without overriding real host/CI environment variables.
for (const envPath of [
  path.join(backendRoot, '.env'),
  path.join(backendRoot, '.env.local'),
  path.join(repoRoot, '.env'),
  path.join(repoRoot, '.env.local'),
]) {
  if (fs.existsSync(envPath)) {
    dotenv.config({ path: envPath, override: false });
  }
}

/** Database connection strings for pooled app queries, direct migrations, and integration tests. */
export interface DatabaseConfig {
  databaseUrl: string;
  migrationDatabaseUrl: string;
  testDatabaseUrl: string;
}

/** Validated runtime configuration consumed by the Express server and middleware. */
export interface AppConfig extends DatabaseConfig {
  nodeEnv: string;
  host: string;
  port: number;
  corsOrigin: string;
  jwtSecret: string;
  jwtExpiresIn: string;
  allowDemoLogin: boolean;
}

/**
 * Splits a comma-separated `CORS_ORIGIN` string and strips trailing slashes so values
 * match browser `Origin` headers reliably.
 */
export function parseCorsOrigins(rawOrigin: string): string[] {
  return rawOrigin
    .split(',')
    .map((item) => item.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

/**
 * Resolves database URLs without requiring `JWT_SECRET`, allowing standalone CLI scripts
 * like `migrate.ts` to run with only database credentials configured.
 */
export function loadDatabaseConfig(
  nodeEnv: string = process.env.NODE_ENV ?? 'development'
): DatabaseConfig {
  const databaseUrl =
    process.env.DATABASE_URL?.trim() ||
    (nodeEnv === 'production'
      ? ''
      : 'postgresql://postgres:postgres@localhost:5432/event_booking');
  const testDatabaseUrl =
    process.env.TEST_DATABASE_URL?.trim() ||
    'postgresql://postgres:postgres@localhost:5432/event_booking_test';

  if (!databaseUrl) {
    throw new Error('DATABASE_URL environment variable must be set in production.');
  }

  const migrationDatabaseUrl =
    process.env.DATABASE_URL_UNPOOLED?.trim() || databaseUrl;

  return {
    databaseUrl,
    migrationDatabaseUrl,
    testDatabaseUrl,
  };
}

/** Loads and validates full server configuration, failing fast if `JWT_SECRET` is missing or weak. */
export function loadConfig(): AppConfig {
  const nodeEnv = process.env.NODE_ENV ?? 'development';
  const host = process.env.HOST?.trim() || '0.0.0.0';
  const rawPort = process.env.PORT?.trim();
  const parsedPort = rawPort ? Number(rawPort) : 4000;
  const corsOrigin = process.env.CORS_ORIGIN ?? 'http://localhost:5173';
  const { databaseUrl, migrationDatabaseUrl, testDatabaseUrl } = loadDatabaseConfig(nodeEnv);

  const jwtSecret =
    process.env.JWT_SECRET ??
    (nodeEnv === 'test' ? 'test-only-jwt-secret-key-at-least-32-chars' : '');

  if (!jwtSecret || jwtSecret.length < 16) {
    throw new Error(
      'JWT_SECRET environment variable must be set and at least 16 characters long.'
    );
  }

  return {
    nodeEnv,
    host,
    port: Number.isInteger(parsedPort) && parsedPort > 0 && parsedPort <= 65535 ? parsedPort : 4000,
    corsOrigin,
    databaseUrl,
    migrationDatabaseUrl,
    testDatabaseUrl,
    jwtSecret,
    jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '1d',
    allowDemoLogin: process.env.ALLOW_DEMO_LOGIN?.trim().toLowerCase() !== 'false',
  };
}

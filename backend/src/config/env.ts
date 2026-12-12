import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backendRoot = path.resolve(__dirname, '../..');
const repoRoot = path.resolve(backendRoot, '..');

for (const envPath of [path.join(backendRoot, '.env'), path.join(repoRoot, '.env')]) {
  if (fs.existsSync(envPath)) {
    dotenv.config({ path: envPath, override: false });
  }
}

export interface AppConfig {
  nodeEnv: string;
  host: string;
  port: number;
  corsOrigin: string;
  databaseUrl: string;
  testDatabaseUrl: string;
  jwtSecret: string;
  jwtExpiresIn: string;
}

export function parseCorsOrigins(rawOrigin: string): string[] {
  return rawOrigin
    .split(',')
    .map((item) => item.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

export function loadConfig(): AppConfig {
  const nodeEnv = process.env.NODE_ENV ?? 'development';
  const host = process.env.HOST?.trim() || '0.0.0.0';
  const rawPort = process.env.PORT?.trim();
  const parsedPort = rawPort ? Number(rawPort) : 4000;
  const corsOrigin = process.env.CORS_ORIGIN ?? 'http://localhost:5173';
  const databaseUrl =
    process.env.DATABASE_URL ??
    (nodeEnv === 'production'
      ? ''
      : 'postgresql://postgres:postgres@localhost:5432/event_booking');
  const testDatabaseUrl =
    process.env.TEST_DATABASE_URL ??
    'postgresql://postgres:postgres@localhost:5432/event_booking_test';

  if (!databaseUrl) {
    throw new Error('DATABASE_URL environment variable must be set in production.');
  }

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
    testDatabaseUrl,
    jwtSecret,
    jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '1d',
  };
}

import { afterEach, describe, expect, it } from 'vitest';
import { loadConfig, loadDatabaseConfig, parseCorsOrigins } from '../src/config/env.js';
import { buildPoolConfig } from '../src/db/pool.js';

describe('deployment configuration helpers', () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it('normalizes CORS origins by trimming whitespace and trailing slashes', () => {
    expect(
      parseCorsOrigins(' https://mintpass.vercel.app/ , http://localhost:5173/ , ')
    ).toEqual(['https://mintpass.vercel.app', 'http://localhost:5173']);
  });

  it('reads HOST and PORT from environment variables with 0.0.0.0:4000 fallback', () => {
    process.env.NODE_ENV = 'test';
    delete process.env.HOST;
    delete process.env.PORT;
    expect(loadConfig()).toMatchObject({ host: '0.0.0.0', port: 4000 });

    process.env.HOST = '127.0.0.1';
    process.env.PORT = '10000';
    expect(loadConfig()).toMatchObject({ host: '127.0.0.1', port: 10000 });
  });

  it('requires DATABASE_URL in production mode', () => {
    process.env.NODE_ENV = 'production';
    process.env.JWT_SECRET = 'prod-jwt-secret-at-least-32-characters-long';
    delete process.env.DATABASE_URL;

    expect(() => loadConfig()).toThrow(/DATABASE_URL/);
  });

  it('uses DATABASE_URL_UNPOOLED for migrations when present and falls back to DATABASE_URL', () => {
    process.env.NODE_ENV = 'production';
    process.env.DATABASE_URL = 'postgresql://user:pass@ep-pooler.us-east-2.aws.neon.tech/neondb';
    delete process.env.DATABASE_URL_UNPOOLED;

    expect(loadDatabaseConfig('production')).toMatchObject({
      databaseUrl: 'postgresql://user:pass@ep-pooler.us-east-2.aws.neon.tech/neondb',
      migrationDatabaseUrl: 'postgresql://user:pass@ep-pooler.us-east-2.aws.neon.tech/neondb',
    });

    process.env.DATABASE_URL_UNPOOLED = 'postgresql://user:pass@ep.us-east-2.aws.neon.tech/neondb';
    expect(loadDatabaseConfig('production')).toMatchObject({
      databaseUrl: 'postgresql://user:pass@ep-pooler.us-east-2.aws.neon.tech/neondb',
      migrationDatabaseUrl: 'postgresql://user:pass@ep.us-east-2.aws.neon.tech/neondb',
    });
  });

  it('keeps SSL disabled for localhost and enables SSL for hosted databases', () => {
    delete process.env.DATABASE_SSL;
    process.env.NODE_ENV = 'development';
    expect(
      buildPoolConfig('postgresql://postgres:postgres@localhost:5432/event_booking').ssl
    ).toBeUndefined();

    process.env.NODE_ENV = 'production';
    expect(
      buildPoolConfig('postgresql://postgres:postgres@localhost:5432/event_booking').ssl
    ).toBeUndefined();

    const hosted = buildPoolConfig(
      'postgresql://user:pass@dpg-abc123.oregon-postgres.render.com/mintpass?sslmode=require'
    );
    expect(hosted.ssl).toEqual({ rejectUnauthorized: false });
    expect(hosted.connectionString).toBe(
      'postgresql://user:pass@dpg-abc123.oregon-postgres.render.com/mintpass'
    );

    const internalRender = buildPoolConfig('postgresql://user:pass@dpg-abc123-a/mintpass');
    expect(internalRender.ssl).toEqual({ rejectUnauthorized: false });

    process.env.DATABASE_SSL = 'false';
    expect(buildPoolConfig('postgresql://user:pass@dpg-abc123-a/mintpass').ssl).toBe(false);
  });
});

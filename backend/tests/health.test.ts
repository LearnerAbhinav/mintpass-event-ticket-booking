import { Pool } from 'pg';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { AppConfig } from '../src/config/env.js';

const testConfig: AppConfig = {
  nodeEnv: 'test',
  host: '127.0.0.1',
  port: 4000,
  corsOrigin: 'http://localhost:5173',
  databaseUrl: 'postgresql://postgres:postgres@localhost:5432/event_booking',
  migrationDatabaseUrl: 'postgresql://postgres:postgres@localhost:5432/event_booking',
  testDatabaseUrl: 'postgresql://postgres:postgres@localhost:5432/event_booking_test',
  jwtSecret: 'test-only-jwt-secret-key-at-least-32-chars',
  jwtExpiresIn: '1d',
  allowDemoLogin: true,
};

describe('liveness and health endpoints', () => {
  it('GET /api/ping responds 200 without querying PostgreSQL', async () => {
    const queryMock = vi.fn();
    const mockPool = { query: queryMock } as unknown as Pool;
    const app = createApp(mockPool, testConfig);

    const res = await request(app).get('/api/ping');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
    expect(queryMock).not.toHaveBeenCalled();
  });

  it('GET /api/health verifies PostgreSQL connectivity with SELECT 1', async () => {
    const queryMock = vi.fn().mockResolvedValue({ rows: [{ '?column?': 1 }] });
    const mockPool = { query: queryMock } as unknown as Pool;
    const app = createApp(mockPool, testConfig);

    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
    expect(queryMock).toHaveBeenCalledWith('SELECT 1');
  });
});

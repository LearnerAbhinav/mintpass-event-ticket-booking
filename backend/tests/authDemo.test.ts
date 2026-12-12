import jwt from 'jsonwebtoken';
import { Pool } from 'pg';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { AppConfig } from '../src/config/env.js';

function makeConfig(allowDemoLogin: boolean): AppConfig {
  return {
    nodeEnv: 'test',
    host: '127.0.0.1',
    port: 4000,
    corsOrigin: 'http://localhost:5173',
    databaseUrl: 'postgresql://postgres:postgres@localhost:5432/event_booking',
    migrationDatabaseUrl: 'postgresql://postgres:postgres@localhost:5432/event_booking',
    testDatabaseUrl: 'postgresql://postgres:postgres@localhost:5432/event_booking_test',
    jwtSecret: 'test-only-jwt-secret-key-at-least-32-chars',
    jwtExpiresIn: '1d',
    allowDemoLogin,
  };
}

describe('POST /api/auth/demo', () => {
  it('provisions and signs in the standard demo user with a valid JWT', async () => {
    const demoRow = {
      id: 'demo-user-1',
      name: 'Demo Guest',
      email: 'demo@mintpass.app',
      password_hash: '$2a$12$dummyhash',
      role: 'user',
      created_at: new Date('2026-12-12T00:00:00.000Z'),
    };

    const queryMock = vi
      .fn()
      .mockResolvedValueOnce({ rows: [] }) // initial findByEmail
      .mockResolvedValueOnce({ rows: [] }) // INSERT ON CONFLICT DO NOTHING
      .mockResolvedValueOnce({ rows: [demoRow] }); // findByEmail after insert

    const mockPool = { query: queryMock } as unknown as Pool;
    const config = makeConfig(true);
    const app = createApp(mockPool, config);

    const res = await request(app).post('/api/auth/demo').send({ role: 'user' });

    expect(res.status).toBe(200);
    expect(res.body.user).toEqual({
      id: 'demo-user-1',
      name: 'Demo Guest',
      email: 'demo@mintpass.app',
      role: 'user',
      createdAt: '2026-12-12T00:00:00.000Z',
    });
    expect(typeof res.body.token).toBe('string');

    const decoded = jwt.verify(res.body.token, config.jwtSecret) as {
      sub: string;
      email: string;
      role: string;
    };
    expect(decoded).toMatchObject({
      sub: 'demo-user-1',
      email: 'demo@mintpass.app',
      role: 'user',
    });
  });

  it('provisions and signs in the demo admin when role is admin', async () => {
    const adminRow = {
      id: 'demo-admin-1',
      name: 'Demo Admin',
      email: 'demo-admin@mintpass.app',
      password_hash: '$2a$12$dummyhash',
      role: 'admin',
      created_at: new Date('2026-12-12T00:00:00.000Z'),
    };

    const queryMock = vi
      .fn()
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [adminRow] });

    const mockPool = { query: queryMock } as unknown as Pool;
    const config = makeConfig(true);
    const app = createApp(mockPool, config);

    const res = await request(app).post('/api/auth/demo').send({ role: 'admin' });

    expect(res.status).toBe(200);
    expect(res.body.user).toEqual({
      id: 'demo-admin-1',
      name: 'Demo Admin',
      email: 'demo-admin@mintpass.app',
      role: 'admin',
      createdAt: '2026-12-12T00:00:00.000Z',
    });

    const decoded = jwt.verify(res.body.token, config.jwtSecret) as {
      sub: string;
      email: string;
      role: string;
    };
    expect(decoded).toMatchObject({
      sub: 'demo-admin-1',
      email: 'demo-admin@mintpass.app',
      role: 'admin',
    });
  });

  it('returns 400 for an unsupported demo role', async () => {
    const queryMock = vi.fn();
    const mockPool = { query: queryMock } as unknown as Pool;
    const app = createApp(mockPool, makeConfig(true));

    const res = await request(app).post('/api/auth/demo').send({ role: 'superadmin' });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
    expect(queryMock).not.toHaveBeenCalled();
  });

  it('returns 403 when ALLOW_DEMO_LOGIN is disabled', async () => {
    const queryMock = vi.fn();
    const mockPool = { query: queryMock } as unknown as Pool;
    const app = createApp(mockPool, makeConfig(false));

    const res = await request(app).post('/api/auth/demo');

    expect(res.status).toBe(403);
    expect(res.body.code).toBe('FORBIDDEN');
    expect(queryMock).not.toHaveBeenCalled();
  });

  it('rejects if stored demo account role does not match requested role', async () => {
    const queryMock = vi.fn().mockResolvedValueOnce({
      rows: [
        {
          id: 'admin-1',
          name: 'Admin',
          email: 'demo@mintpass.app',
          password_hash: '$2a$12$dummyhash',
          role: 'admin',
          created_at: new Date('2026-12-12T00:00:00.000Z'),
        },
      ],
    });
    const mockPool = { query: queryMock } as unknown as Pool;
    const app = createApp(mockPool, makeConfig(true));

    const res = await request(app).post('/api/auth/demo').send({ role: 'user' });

    expect(res.status).toBe(403);
    expect(res.body.code).toBe('FORBIDDEN');
  });
});

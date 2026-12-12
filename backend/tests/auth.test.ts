import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { Pool } from 'pg';
import { createApp } from '../src/app.js';
import { seedAdmin } from '../src/db/seedAdmin.js';
import { closeTestPool, getTestPool, resetTestDatabase } from './helpers/testDb.js';

describe('Authentication API', () => {
  let pool: Pool;
  let app: ReturnType<typeof createApp>;

  beforeAll(async () => {
    pool = await getTestPool();
    app = createApp(pool);
  });

  beforeEach(async () => {
    await resetTestDatabase(pool);
  });

  afterAll(async () => {
    await closeTestPool();
  });

  it('registers a user, hashes the password, and returns a JWT token', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Alice Johnson',
      email: 'Alice@Example.com',
      password: 'Password123!',
    });

    expect(res.status).toBe(201);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user).toMatchObject({
      name: 'Alice Johnson',
      email: 'alice@example.com',
      role: 'user',
    });
    expect(res.body.user.password).toBeUndefined();
    expect(res.body.user.passwordHash).toBeUndefined();

    const dbRes = await pool.query<{ password_hash: string; role: string }>(
      'SELECT password_hash, role FROM users WHERE email = $1',
      ['alice@example.com']
    );
    expect(dbRes.rows).toHaveLength(1);
    expect(dbRes.rows[0]?.password_hash).not.toBe('Password123!');
    expect(dbRes.rows[0]?.password_hash.startsWith('$2')).toBe(true);
    expect(dbRes.rows[0]?.role).toBe('user');
  });

  it('never allows public registration to assign an admin role', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Sneaky User',
      email: 'sneaky@example.com',
      password: 'Password123!',
      role: 'admin',
    });

    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('user');

    const adminAttempt = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${res.body.token}`)
      .send({
        eventCode: 'EVT-999',
        name: 'Unauthorized Event',
        venue: 'Hall A',
        category: 'Tech',
        eventDate: new Date(Date.now() + 86400000).toISOString(),
        ticketPrice: 25,
        availableSeats: 10,
      });

    expect(adminAttempt.status).toBe(403);
  });

  it('rejects duplicate email registration with 409 conflict', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Alice',
      email: 'dup@example.com',
      password: 'Password123!',
    });

    const res = await request(app).post('/api/auth/register').send({
      name: 'Alice Two',
      email: 'DUP@example.com',
      password: 'Password123!',
    });

    expect(res.status).toBe(409);
    expect(res.body.message).toBeTruthy();
  });

  it('validates registration input and returns 400 for invalid payloads', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: '',
      email: 'not-an-email',
      password: '123',
    });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });

  it('logs in a registered user and rejects invalid credentials', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Bob Builder',
      email: 'bob@example.com',
      password: 'StrongPassword1!',
    });

    const okRes = await request(app).post('/api/auth/login').send({
      email: 'BOB@example.com',
      password: 'StrongPassword1!',
    });

    expect(okRes.status).toBe(200);
    expect(okRes.body.token).toEqual(expect.any(String));
    expect(okRes.body.user.email).toBe('bob@example.com');

    const badPassword = await request(app).post('/api/auth/login').send({
      email: 'bob@example.com',
      password: 'WrongPassword!',
    });
    expect(badPassword.status).toBe(401);

    const unknownUser = await request(app).post('/api/auth/login').send({
      email: 'missing@example.com',
      password: 'StrongPassword1!',
    });
    expect(unknownUser.status).toBe(401);
  });

  it('seeds an admin user from provided credentials and allows admin login', async () => {
    await seedAdmin(pool, {
      name: 'Platform Admin',
      email: 'admin@example.com',
      password: 'AdminPassword123!',
    });

    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'admin@example.com',
      password: 'AdminPassword123!',
    });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.user.role).toBe('admin');
  });

  it('rejects missing, malformed, and invalid JWT tokens on protected routes', async () => {
    const missingToken = await request(app).get('/api/bookings/me');
    expect(missingToken.status).toBe(401);

    const invalidToken = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', 'Bearer not-a-valid-jwt-token');
    expect(invalidToken.status).toBe(401);
  });
});

import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { Pool } from 'pg';
import { createApp } from '../src/app.js';
import { seedAdmin } from '../src/db/seedAdmin.js';
import { closeTestPool, getTestPool, resetTestDatabase } from './helpers/testDb.js';

describe('Booking Concurrency and Atomicity', () => {
  let pool: Pool;
  let app: ReturnType<typeof createApp>;
  let adminToken: string;

  beforeAll(async () => {
    pool = await getTestPool();
    app = createApp(pool);
  });

  beforeEach(async () => {
    await resetTestDatabase(pool);
    await seedAdmin(pool, {
      name: 'Admin User',
      email: 'admin@example.com',
      password: 'AdminPassword123!',
    });

    const login = await request(app).post('/api/auth/login').send({
      email: 'admin@example.com',
      password: 'AdminPassword123!',
    });
    adminToken = login.body.token;
  });

  afterAll(async () => {
    await closeTestPool();
  });

  it('prevents overselling when multiple users book limited seats concurrently', async () => {
    const eventRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'RACE-5',
        name: 'Limited Capacity Concert',
        venue: 'Main Stage',
        category: 'Music',
        eventDate: new Date(Date.now() + 48 * 3600 * 1000).toISOString(),
        ticketPrice: 75,
        availableSeats: 5,
      });
    const eventId = eventRes.body.event.id;

    // Register 8 users trying to book 2 tickets each (total demand = 16, supply = 5)
    const tokens: string[] = [];
    for (let i = 0; i < 8; i++) {
      const reg = await request(app).post('/api/auth/register').send({
        name: `Racer ${i}`,
        email: `racer${i}@example.com`,
        password: 'Password123!',
      });
      tokens.push(reg.body.token);
    }

    const responses = await Promise.all(
      tokens.map((token) =>
        request(app)
          .post(`/api/events/${eventId}/book`)
          .set('Authorization', `Bearer ${token}`)
          .send({ tickets: 2 })
      )
    );

    const successes = responses.filter((r) => r.status === 201);
    const conflicts = responses.filter((r) => r.status === 409);

    expect(successes).toHaveLength(2); // 2 * 2 = 4 seats booked, 1 left (not enough for 2)
    expect(conflicts).toHaveLength(6);

    const eventAfter = await request(app)
      .get(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(eventAfter.body.event.availableSeats).toBe(1);

    const bookingStats = await pool.query<{ count: string; sum: string }>(
      `SELECT COUNT(*)::text AS count, COALESCE(SUM(tickets), 0)::text AS sum
       FROM bookings
       WHERE event_id = $1 AND status = 'confirmed'`,
      [eventId]
    );
    expect(Number(bookingStats.rows[0]?.count)).toBe(2);
    expect(Number(bookingStats.rows[0]?.sum)).toBe(4);
  });

  it('prevents double seat restoration when cancellation is triggered concurrently', async () => {
    const eventRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'RACE-CANCEL',
        name: 'Concurrent Cancel Event',
        venue: 'Studio B',
        category: 'Tech',
        eventDate: new Date(Date.now() + 48 * 3600 * 1000).toISOString(),
        ticketPrice: 40,
        availableSeats: 10,
      });
    const eventId = eventRes.body.event.id;

    const reg = await request(app).post('/api/auth/register').send({
      name: 'Canceller',
      email: 'canceller@example.com',
      password: 'Password123!',
    });
    const token = reg.body.token;

    const bookingRes = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets: 4 });
    const bookingId = bookingRes.body.booking.id;

    const cancelAttempts = await Promise.all([
      request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${token}`),
      request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${token}`),
    ]);

    const okCount = cancelAttempts.filter((r) => r.status === 200).length;
    const conflictCount = cancelAttempts.filter((r) => r.status === 409).length;
    expect(okCount).toBe(1);
    expect(conflictCount).toBe(1);

    const eventAfter = await request(app)
      .get(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(eventAfter.body.event.availableSeats).toBe(10);
  });

  it('rolls back seat decrement atomically when booking insert fails mid-transaction', async () => {
    const eventRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'ROLLBACK-1',
        name: 'Atomicity Check Event',
        venue: 'Main Hall',
        category: 'Tech',
        eventDate: new Date(Date.now() + 48 * 3600 * 1000).toISOString(),
        ticketPrice: 50,
        availableSeats: 12,
      });
    const eventId = eventRes.body.event.id;

    // Import BookingService directly and invoke with a non-existent user UUID
    // so seat decrement succeeds inside the transaction and INSERT fails on FK.
    const { BookingService } = await import('../src/services/booking.service.js');
    const bookingService = new BookingService(pool);

    await expect(
      bookingService.bookTickets(
        '00000000-0000-4000-8000-000000000099',
        eventId,
        3
      )
    ).rejects.toThrow();

    const eventAfter = await request(app)
      .get(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(eventAfter.body.event.availableSeats).toBe(12);
  });
});

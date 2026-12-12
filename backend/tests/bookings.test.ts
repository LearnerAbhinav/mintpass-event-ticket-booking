import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { Pool } from 'pg';
import { createApp } from '../src/app.js';
import { seedAdmin } from '../src/db/seedAdmin.js';
import { closeTestPool, getTestPool, resetTestDatabase } from './helpers/testDb.js';

function futureIso(hoursAhead: number): string {
  return new Date(Date.now() + hoursAhead * 3600 * 1000).toISOString();
}

function pastIso(hoursAgo: number): string {
  return new Date(Date.now() - hoursAgo * 3600 * 1000).toISOString();
}

describe('Bookings API', () => {
  let pool: Pool;
  let app: ReturnType<typeof createApp>;
  let adminToken: string;
  let userToken: string;
  let otherUserToken: string;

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

    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'admin@example.com',
      password: 'AdminPassword123!',
    });
    adminToken = adminLogin.body.token;

    const u1 = await request(app).post('/api/auth/register').send({
      name: 'User One',
      email: 'user1@example.com',
      password: 'UserPassword123!',
    });
    userToken = u1.body.token;

    const u2 = await request(app).post('/api/auth/register').send({
      name: 'User Two',
      email: 'user2@example.com',
      password: 'UserPassword123!',
    });
    otherUserToken = u2.body.token;
  });

  afterAll(async () => {
    await closeTestPool();
  });

  async function createUpcomingEvent(overrides: Record<string, unknown> = {}) {
    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'BOOK-101',
        name: 'Clean Architecture Workshop',
        venue: 'Mint Auditorium',
        category: 'Workshop',
        eventDate: futureIso(48),
        ticketPrice: 45.25,
        currency: 'INR',
        availableSeats: 10,
        ...overrides,
      });
    return res.body.event;
  }

  it('books tickets, calculates total price and currency at booking time, and decrements seats', async () => {
    const event = await createUpcomingEvent();

    const bookRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 3 });

    expect(bookRes.status).toBe(201);
    expect(bookRes.body.booking).toMatchObject({
      eventId: event.id,
      tickets: 3,
      unitPrice: 45.25,
      totalPrice: 135.75,
      currency: 'INR',
      status: 'confirmed',
    });
    expect(bookRes.body.booking.bookedAt).toBeTruthy();

    // Admin updates ticket price and currency later; booking must preserve original snapshot
    await request(app)
      .put(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ ticketPrice: 99.0, currency: 'USD' });

    const myBookings = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${userToken}`);

    expect(myBookings.status).toBe(200);
    expect(myBookings.body.bookings).toHaveLength(1);
    expect(myBookings.body.bookings[0]).toMatchObject({
      id: bookRes.body.booking.id,
      tickets: 3,
      unitPrice: 45.25,
      totalPrice: 135.75,
      currency: 'INR',
      status: 'confirmed',
    });
    expect(myBookings.body.bookings[0].event.availableSeats).toBe(7);
    expect(myBookings.body.bookings[0].event.currency).toBe('USD');
  });

  it('validates ticket count and rejects exceeding available seats', async () => {
    const event = await createUpcomingEvent({ availableSeats: 4 });

    const zeroTickets = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 0 });
    expect(zeroTickets.status).toBe(400);

    const floatTickets = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1.5 });
    expect(floatTickets.status).toBe(400);

    const tooMany = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 5 });
    expect(tooMany.status).toBe(409);

    const eventCheck = await request(app)
      .get(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(eventCheck.body.event.availableSeats).toBe(4);
  });

  it('rejects booking an event that has already started', async () => {
    const pastEventRow = await pool.query<{ id: string }>(
      `INSERT INTO events (event_code, name, venue, category, event_date, ticket_price, available_seats)
       VALUES ('PAST-BOOK', 'Started Event', 'Hall Z', 'Tech', $1, 25.00, 10)
       RETURNING id`,
      [pastIso(1)]
    );

    const res = await request(app)
      .post(`/api/events/${pastEventRow.rows[0]!.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 });

    expect(res.status).toBe(409);
  });

  it('allows only the owner to cancel before event start, restores seats, and blocks double cancel', async () => {
    const event = await createUpcomingEvent({ availableSeats: 10 });

    const bookRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 4 });
    const bookingId = bookRes.body.booking.id;

    // Another user cannot cancel
    const otherCancel = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${otherUserToken}`);
    expect(otherCancel.status).toBe(403);

    // Owner cancels once
    const cancelRes = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.booking.status).toBe('cancelled');
    expect(cancelRes.body.booking.cancelledAt).toBeTruthy();

    // Seats restored
    const eventAfter = await request(app)
      .get(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(eventAfter.body.event.availableSeats).toBe(10);

    // Second cancel fails
    const secondCancel = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(secondCancel.status).toBe(409);

    // Seats remain 10 (not double restored)
    const eventFinal = await request(app)
      .get(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(eventFinal.body.event.availableSeats).toBe(10);
  });

  it('rejects cancellation after the event has already started', async () => {
    const event = await createUpcomingEvent({ availableSeats: 10 });

    const bookRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2 });
    const bookingId = bookRes.body.booking.id;

    // Move event start time into the past
    await pool.query('UPDATE events SET event_date = $1 WHERE id = $2', [
      pastIso(1),
      event.id,
    ]);

    const cancelRes = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${userToken}`);

    expect(cancelRes.status).toBe(409);

    const eventAfter = await request(app)
      .get(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(eventAfter.body.event.availableSeats).toBe(8);
  });
});

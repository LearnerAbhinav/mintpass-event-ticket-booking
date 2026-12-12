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

describe('Events API', () => {
  let pool: Pool;
  let app: ReturnType<typeof createApp>;
  let adminToken: string;
  let userToken: string;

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

    const userRegister = await request(app).post('/api/auth/register').send({
      name: 'Regular User',
      email: 'user@example.com',
      password: 'UserPassword123!',
    });
    userToken = userRegister.body.token;
  });

  afterAll(async () => {
    await closeTestPool();
  });

  it('allows only admins to create events and enforces unique event codes', async () => {
    const payload = {
      eventCode: 'CONF-2026',
      name: 'Software Craftsmanship Summit',
      venue: 'Bengaluru Convention Center',
      category: 'Conference',
      eventDate: futureIso(48),
      ticketPrice: 149.5,
      currency: 'INR',
      availableSeats: 100,
    };

    const unauth = await request(app).post('/api/events').send(payload);
    expect(unauth.status).toBe(401);

    const nonAdmin = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${userToken}`)
      .send(payload);
    expect(nonAdmin.status).toBe(403);

    const invalidCurrency = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ ...payload, currency: 'BTC' });
    expect(invalidCurrency.status).toBe(400);

    const created = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(payload);
    expect(created.status).toBe(201);
    expect(created.body.event).toMatchObject({
      eventCode: 'CONF-2026',
      name: 'Software Craftsmanship Summit',
      venue: 'Bengaluru Convention Center',
      category: 'Conference',
      ticketPrice: 149.5,
      currency: 'INR',
      availableSeats: 100,
    });

    const duplicate = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ ...payload, name: 'Different Name' });
    expect(duplicate.status).toBe(409);

    const pastEventAttempt = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        ...payload,
        eventCode: 'PAST-ATTEMPT',
        eventDate: pastIso(24),
      });
    expect(pastEventAttempt.status).toBe(400);
    expect(pastEventAttempt.body.message).toMatch(/future/i);
  });

  it('lists only upcoming events ordered by event date and requires authentication', async () => {
    await pool.query(
      `INSERT INTO events (event_code, name, venue, category, event_date, ticket_price, available_seats)
       VALUES
         ('PAST-1', 'Past Meetup', 'Old Hall', 'Meetup', $1, 10.00, 20),
         ('FUT-2', 'Later Concert', 'Arena', 'Music', $2, 80.00, 50),
         ('FUT-1', 'Earlier Workshop', 'Studio', 'Workshop', $3, 35.00, 30)`,
      [pastIso(5), futureIso(72), futureIso(24)]
    );

    const unauthList = await request(app).get('/api/events');
    expect(unauthList.status).toBe(401);

    const unauthSearch = await request(app).get('/api/events/search');
    expect(unauthSearch.status).toBe(401);

    const res = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${userToken}`);
    expect(res.status).toBe(200);
    expect(res.body.events).toHaveLength(2);
    expect(res.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
      'FUT-1',
      'FUT-2',
    ]);
  });

  it('searches and filters events by name, venue, category, date range, and price range', async () => {
    const d1 = futureIso(24);
    const d2 = futureIso(72);
    const d3 = futureIso(120);

    await pool.query(
      `INSERT INTO events (event_code, name, venue, category, event_date, ticket_price, currency, available_seats)
       VALUES
         ('S-1', 'TypeScript Deep Dive', 'Mint Hall', 'Workshop', $1, 40.00, 'USD', 20),
         ('S-2', 'Jazz Under the Stars', 'Garden Amphitheater', 'Music', $2, 95.00, 'USD', 50),
         ('S-3', 'Postgres Internals Live', 'Mint Hall', 'Conference', $3, 1499.00, 'INR', 80)`,
      [d1, d2, d3]
    );

    const byNameAndVenue = await request(app)
      .get('/api/events/search')
      .set('Authorization', `Bearer ${userToken}`)
      .query({ name: 'Postgres', venue: 'Mint' });
    expect(byNameAndVenue.status).toBe(200);
    expect(byNameAndVenue.body.events).toHaveLength(1);
    expect(byNameAndVenue.body.events[0].eventCode).toBe('S-3');

    const byCategoryAndPrice = await request(app)
      .get('/api/events/search')
      .set('Authorization', `Bearer ${userToken}`)
      .query({ category: 'Music', minPrice: '50', maxPrice: '120' });
    expect(byCategoryAndPrice.status).toBe(200);
    expect(byCategoryAndPrice.body.events).toHaveLength(1);
    expect(byCategoryAndPrice.body.events[0].eventCode).toBe('S-2');

    const byCurrency = await request(app)
      .get('/api/events/search')
      .set('Authorization', `Bearer ${userToken}`)
      .query({ currency: 'INR' });
    expect(byCurrency.status).toBe(200);
    expect(byCurrency.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
      'S-3',
    ]);

    const byDateRange = await request(app)
      .get('/api/events/search')
      .set('Authorization', `Bearer ${userToken}`)
      .query({ startDate: futureIso(12), endDate: futureIso(80) });
    expect(byDateRange.status).toBe(200);
    expect(byDateRange.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
      'S-1',
      'S-2',
    ]);
  });

  it('updates event metadata as admin and forbids direct modification of availableSeats', async () => {
    const created = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'UPD-1',
        name: 'Original Title',
        venue: 'Hall 1',
        category: 'Tech',
        eventDate: futureIso(48),
        ticketPrice: 50,
        availableSeats: 40,
      });
    const eventId = created.body.event.id;

    const directSeatChange = await request(app)
      .put(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Updated Title',
        availableSeats: 999,
      });
    expect(directSeatChange.status).toBe(400);

    const nonAdminUpdate = await request(app)
      .put(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ name: 'Hijacked Title' });
    expect(nonAdminUpdate.status).toBe(403);

    const validUpdate = await request(app)
      .put(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Updated Title',
        ticketPrice: 65,
      });
    expect(validUpdate.status).toBe(200);
    expect(validUpdate.body.event).toMatchObject({
      name: 'Updated Title',
      ticketPrice: 65,
      availableSeats: 40,
    });

    // Duplicate eventCode on update returns 409 conflict
    await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'UPD-2',
        name: 'Second Event',
        venue: 'Hall 2',
        category: 'Tech',
        eventDate: futureIso(60),
        ticketPrice: 55,
        availableSeats: 20,
      });

    const dupCodeUpdate = await request(app)
      .put(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ eventCode: 'UPD-2' });
    expect(dupCodeUpdate.status).toBe(409);

    const pastDateMove = await request(app)
      .put(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ eventDate: pastIso(12) });
    expect(pastDateMove.status).toBe(400);
    expect(pastDateMove.body.message).toMatch(/future/i);

    // Unrelated edits on an event that has already started remain allowed
    const startedRow = await pool.query<{ id: string }>(
      `INSERT INTO events (event_code, name, venue, category, event_date, ticket_price, currency, available_seats)
       VALUES ('PAST-EDIT', 'Started Session', 'Hall 3', 'Meetup', $1, 10.00, 'USD', 5)
       RETURNING id`,
      [pastIso(3)]
    );
    const unrelatedEditOnPast = await request(app)
      .put(`/api/events/${startedRow.rows[0]!.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Started Session (Updated Venue)', venue: 'Hall 4' });
    expect(unrelatedEditOnPast.status).toBe(200);
    expect(unrelatedEditOnPast.body.event.name).toBe('Started Session (Updated Venue)');
  });

  it('allows admin to add seats and validates seat count', async () => {
    const created = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'SEAT-1',
        name: 'Capacity Event',
        venue: 'Hall 2',
        category: 'Tech',
        eventDate: futureIso(36),
        ticketPrice: 30,
        availableSeats: 15,
      });
    const eventId = created.body.event.id;

    const invalidSeats = await request(app)
      .post(`/api/events/${eventId}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 0 });
    expect(invalidSeats.status).toBe(400);

    const nonAdmin = await request(app)
      .post(`/api/events/${eventId}/add-seats`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ seats: 10 });
    expect(nonAdmin.status).toBe(403);

    const added = await request(app)
      .post(`/api/events/${eventId}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 10 });
    expect(added.status).toBe(200);
    expect(added.body.event.availableSeats).toBe(25);
  });

  it('deletes events without bookings and blocks deleting events with booking history', async () => {
    const e1 = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'DEL-OK',
        name: 'Deletable Event',
        venue: 'Room A',
        category: 'Meetup',
        eventDate: futureIso(24),
        ticketPrice: 15,
        availableSeats: 20,
      });

    const delOk = await request(app)
      .delete(`/api/events/${e1.body.event.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delOk.status).toBe(200);

    const e2 = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'DEL-HIST',
        name: 'Booked Event',
        venue: 'Room B',
        category: 'Meetup',
        eventDate: futureIso(24),
        ticketPrice: 20,
        availableSeats: 20,
      });

    const userRow = await pool.query<{ id: string }>(
      'SELECT id FROM users WHERE email = $1',
      ['user@example.com']
    );
    await pool.query(
      `INSERT INTO bookings (user_id, event_id, tickets, unit_price, total_price, status)
       VALUES ($1, $2, 1, 20.00, 20.00, 'confirmed')`,
      [userRow.rows[0]!.id, e2.body.event.id]
    );

    const delBlocked = await request(app)
      .delete(`/api/events/${e2.body.event.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delBlocked.status).toBe(409);

    const nonAdminDelete = await request(app)
      .delete(`/api/events/${e2.body.event.id}`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(nonAdminDelete.status).toBe(403);
  });
});

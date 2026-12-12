import { PoolClient } from 'pg';
import { Queryable } from '../db/pool.js';
import { SupportedCurrency } from '../validators/event.validators.js';

export type BookingStatus = 'confirmed' | 'cancelled';

export interface BookingWithEventRow {
  id: string;
  user_id: string;
  event_id: string;
  tickets: number;
  unit_price: string;
  total_price: string;
  currency: SupportedCurrency;
  status: BookingStatus;
  booked_at: Date;
  cancelled_at: Date | null;
  event_code: string;
  event_name: string;
  event_venue: string;
  event_category: string;
  event_date: Date;
  event_ticket_price: string;
  event_currency: SupportedCurrency;
  event_available_seats: number;
}

export interface BookingDto {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  unitPrice: number;
  totalPrice: number;
  currency: SupportedCurrency;
  status: BookingStatus;
  bookedAt: string;
  cancelledAt: string | null;
  event: {
    id: string;
    eventCode: string;
    name: string;
    venue: string;
    category: string;
    eventDate: string;
    ticketPrice: number;
    currency: SupportedCurrency;
    availableSeats: number;
  };
}

/** Maps a joined booking/event database row into the camelCase API response DTO. */
export function toBookingDto(row: BookingWithEventRow): BookingDto {
  return {
    id: row.id,
    userId: row.user_id,
    eventId: row.event_id,
    tickets: Number(row.tickets),
    unitPrice: Number(row.unit_price),
    totalPrice: Number(row.total_price),
    currency: row.currency,
    status: row.status,
    bookedAt: row.booked_at instanceof Date ? row.booked_at.toISOString() : String(row.booked_at),
    cancelledAt:
      row.cancelled_at === null
        ? null
        : row.cancelled_at instanceof Date
          ? row.cancelled_at.toISOString()
          : String(row.cancelled_at),
    event: {
      id: row.event_id,
      eventCode: row.event_code,
      name: row.event_name,
      venue: row.event_venue,
      category: row.event_category,
      eventDate:
        row.event_date instanceof Date ? row.event_date.toISOString() : String(row.event_date),
      ticketPrice: Number(row.event_ticket_price),
      currency: row.event_currency,
      availableSeats: Number(row.event_available_seats),
    },
  };
}

export interface LockedEventRow {
  id: string;
  event_code: string;
  name: string;
  venue: string;
  category: string;
  event_date: Date;
  ticket_price: string;
  currency: SupportedCurrency;
  available_seats: number;
}

/**
 * Data-access repository for `bookings` and transactional row locks (`FOR UPDATE`)
 * used to guarantee atomic seat decrements and single-time cancellations.
 */
export class BookingRepository {
  constructor(private readonly db: Queryable) {}

  async lockEventForBooking(
    client: PoolClient,
    eventId: string
  ): Promise<LockedEventRow | null> {
    const result = await client.query<LockedEventRow>(
      `SELECT id, event_code, name, venue, category, event_date, ticket_price, currency, available_seats
       FROM events
       WHERE id = $1
       FOR UPDATE`,
      [eventId]
    );
    return result.rows[0] ?? null;
  }

  async decrementSeatsIfAvailable(
    client: PoolClient,
    eventId: string,
    tickets: number
  ): Promise<number | null> {
    const result = await client.query<{ available_seats: number }>(
      `UPDATE events
       SET available_seats = available_seats - $1,
           updated_at = NOW()
       WHERE id = $2
         AND available_seats >= $1
         AND event_date > NOW()
       RETURNING available_seats`,
      [tickets, eventId]
    );
    return result.rows[0]?.available_seats ?? null;
  }

  async createBooking(
    client: PoolClient,
    params: {
      userId: string;
      eventId: string;
      tickets: number;
      unitPrice: string;
      totalPrice: string;
      currency: SupportedCurrency;
    }
  ): Promise<{
    id: string;
    user_id: string;
    event_id: string;
    tickets: number;
    unit_price: string;
    total_price: string;
    currency: SupportedCurrency;
    status: BookingStatus;
    booked_at: Date;
    cancelled_at: Date | null;
  }> {
    const result = await client.query<{
      id: string;
      user_id: string;
      event_id: string;
      tickets: number;
      unit_price: string;
      total_price: string;
      currency: SupportedCurrency;
      status: BookingStatus;
      booked_at: Date;
      cancelled_at: Date | null;
    }>(
      `INSERT INTO bookings (user_id, event_id, tickets, unit_price, total_price, currency, status)
       VALUES ($1, $2, $3, $4, $5, $6, 'confirmed')
       RETURNING id, user_id, event_id, tickets, unit_price, total_price, currency, status, booked_at, cancelled_at`,
      [
        params.userId,
        params.eventId,
        params.tickets,
        params.unitPrice,
        params.totalPrice,
        params.currency,
      ]
    );
    const created = result.rows[0];
    if (!created) {
      throw new Error('Failed to insert booking.');
    }
    return created;
  }

  async findByUserId(userId: string): Promise<BookingWithEventRow[]> {
    const result = await this.db.query<BookingWithEventRow>(
      `SELECT
         b.id, b.user_id, b.event_id, b.tickets, b.unit_price, b.total_price, b.currency,
         b.status, b.booked_at, b.cancelled_at,
         e.event_code, e.name AS event_name, e.venue AS event_venue,
         e.category AS event_category, e.event_date AS event_date,
         e.ticket_price AS event_ticket_price, e.currency AS event_currency,
         e.available_seats AS event_available_seats
       FROM bookings b
       JOIN events e ON e.id = b.event_id
       WHERE b.user_id = $1
       ORDER BY b.booked_at DESC`,
      [userId]
    );
    return result.rows;
  }

  async lockBookingForCancellation(
    client: PoolClient,
    bookingId: string
  ): Promise<BookingWithEventRow | null> {
    const result = await client.query<BookingWithEventRow>(
      `SELECT
         b.id, b.user_id, b.event_id, b.tickets, b.unit_price, b.total_price, b.currency,
         b.status, b.booked_at, b.cancelled_at,
         e.event_code, e.name AS event_name, e.venue AS event_venue,
         e.category AS event_category, e.event_date AS event_date,
         e.ticket_price AS event_ticket_price, e.currency AS event_currency,
         e.available_seats AS event_available_seats
       FROM bookings b
       JOIN events e ON e.id = b.event_id
       WHERE b.id = $1
       FOR UPDATE OF b, e`,
      [bookingId]
    );
    return result.rows[0] ?? null;
  }

  async markCancelled(
    client: PoolClient,
    bookingId: string
  ): Promise<{ cancelled_at: Date }> {
    const result = await client.query<{ cancelled_at: Date }>(
      `UPDATE bookings
       SET status = 'cancelled',
           cancelled_at = NOW()
       WHERE id = $1 AND status = 'confirmed'
       RETURNING cancelled_at`,
      [bookingId]
    );
    const updated = result.rows[0];
    if (!updated) {
      throw new Error('Failed to cancel booking.');
    }
    return updated;
  }

  async restoreSeats(
    client: PoolClient,
    eventId: string,
    tickets: number
  ): Promise<number> {
    const result = await client.query<{ available_seats: number }>(
      `UPDATE events
       SET available_seats = available_seats + $1,
           updated_at = NOW()
       WHERE id = $2
       RETURNING available_seats`,
      [tickets, eventId]
    );
    const updated = result.rows[0];
    if (!updated) {
      throw new Error('Failed to restore seats.');
    }
    return updated.available_seats;
  }
}

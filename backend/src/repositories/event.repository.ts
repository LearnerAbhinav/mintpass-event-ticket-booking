import { Queryable } from '../db/pool.js';
import {
  CreateEventInput,
  SearchEventsInput,
  SupportedCurrency,
  UpdateEventInput,
} from '../validators/event.validators.js';

export interface EventRow {
  id: string;
  event_code: string;
  name: string;
  venue: string;
  category: string;
  event_date: Date;
  ticket_price: string;
  currency: SupportedCurrency;
  available_seats: number;
  created_at: Date;
  updated_at: Date;
}

export interface EventDto {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  eventDate: string;
  ticketPrice: number;
  currency: SupportedCurrency;
  availableSeats: number;
  createdAt: string;
  updatedAt: string;
}

/** Maps a database `events` row into the camelCase API response DTO. */
export function toEventDto(row: EventRow): EventDto {
  return {
    id: row.id,
    eventCode: row.event_code,
    name: row.name,
    venue: row.venue,
    category: row.category,
    eventDate: row.event_date instanceof Date ? row.event_date.toISOString() : String(row.event_date),
    ticketPrice: Number(row.ticket_price),
    currency: row.currency,
    availableSeats: Number(row.available_seats),
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
    updatedAt: row.updated_at instanceof Date ? row.updated_at.toISOString() : String(row.updated_at),
  };
}

const EVENT_COLUMNS = `
  id, event_code, name, venue, category, event_date,
  ticket_price, currency, available_seats, created_at, updated_at
`;

/** Data-access repository for `events` CRUD, multi-criteria filtering, and seat capacity updates. */
export class EventRepository {
  constructor(private readonly db: Queryable) {}

  async create(input: CreateEventInput): Promise<EventRow> {
    const result = await this.db.query<EventRow>(
      `INSERT INTO events (event_code, name, venue, category, event_date, ticket_price, currency, available_seats)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING ${EVENT_COLUMNS}`,
      [
        input.eventCode,
        input.name,
        input.venue,
        input.category,
        new Date(input.eventDate).toISOString(),
        input.ticketPrice.toFixed(2),
        input.currency,
        input.availableSeats,
      ]
    );
    const created = result.rows[0];
    if (!created) {
      throw new Error('Failed to create event.');
    }
    return created;
  }

  async findById(id: string): Promise<EventRow | null> {
    const result = await this.db.query<EventRow>(
      `SELECT ${EVENT_COLUMNS} FROM events WHERE id = $1 LIMIT 1`,
      [id]
    );
    return result.rows[0] ?? null;
  }

  async findByEventCode(eventCode: string, excludeId?: string): Promise<EventRow | null> {
    if (excludeId) {
      const result = await this.db.query<EventRow>(
        `SELECT ${EVENT_COLUMNS}
         FROM events
         WHERE LOWER(event_code) = LOWER($1) AND id <> $2
         LIMIT 1`,
        [eventCode, excludeId]
      );
      return result.rows[0] ?? null;
    }

    const result = await this.db.query<EventRow>(
      `SELECT ${EVENT_COLUMNS}
       FROM events
       WHERE LOWER(event_code) = LOWER($1)
       LIMIT 1`,
      [eventCode]
    );
    return result.rows[0] ?? null;
  }

  async listUpcoming(): Promise<EventRow[]> {
    const result = await this.db.query<EventRow>(
      `SELECT ${EVENT_COLUMNS}
       FROM events
       WHERE event_date > NOW()
       ORDER BY event_date ASC`
    );
    return result.rows;
  }

  async search(filters: SearchEventsInput): Promise<EventRow[]> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (!filters.includePast) {
      conditions.push('event_date > NOW()');
    }

    const nameQuery = filters.name || filters.q;
    if (nameQuery) {
      params.push(`%${nameQuery}%`);
      const idx = params.length;
      if (filters.q && !filters.name) {
        conditions.push(
          `(name ILIKE $${idx} OR venue ILIKE $${idx} OR category ILIKE $${idx} OR event_code ILIKE $${idx})`
        );
      } else {
        conditions.push(`name ILIKE $${idx}`);
      }
    }

    if (filters.venue) {
      params.push(`%${filters.venue}%`);
      conditions.push(`venue ILIKE $${params.length}`);
    }

    if (filters.category) {
      params.push(`%${filters.category}%`);
      conditions.push(`category ILIKE $${params.length}`);
    }

    if (filters.startDate) {
      params.push(new Date(filters.startDate).toISOString());
      conditions.push(`event_date >= $${params.length}`);
    }

    if (filters.endDate) {
      params.push(new Date(filters.endDate).toISOString());
      conditions.push(`event_date <= $${params.length}`);
    }

    if (filters.minPrice !== undefined) {
      params.push(filters.minPrice.toFixed(2));
      conditions.push(`ticket_price >= $${params.length}`);
    }

    if (filters.maxPrice !== undefined) {
      params.push(filters.maxPrice.toFixed(2));
      conditions.push(`ticket_price <= $${params.length}`);
    }

    if (filters.currency) {
      params.push(filters.currency);
      conditions.push(`currency = $${params.length}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const result = await this.db.query<EventRow>(
      `SELECT ${EVENT_COLUMNS}
       FROM events
       ${whereClause}
       ORDER BY event_date ASC`,
      params
    );
    return result.rows;
  }

  async update(id: string, input: UpdateEventInput): Promise<EventRow | null> {
    const sets: string[] = [];
    const params: unknown[] = [];

    if (input.eventCode !== undefined) {
      params.push(input.eventCode);
      sets.push(`event_code = $${params.length}`);
    }
    if (input.name !== undefined) {
      params.push(input.name);
      sets.push(`name = $${params.length}`);
    }
    if (input.venue !== undefined) {
      params.push(input.venue);
      sets.push(`venue = $${params.length}`);
    }
    if (input.category !== undefined) {
      params.push(input.category);
      sets.push(`category = $${params.length}`);
    }
    if (input.eventDate !== undefined) {
      params.push(new Date(input.eventDate).toISOString());
      sets.push(`event_date = $${params.length}`);
    }
    if (input.ticketPrice !== undefined) {
      params.push(input.ticketPrice.toFixed(2));
      sets.push(`ticket_price = $${params.length}`);
    }
    if (input.currency !== undefined) {
      params.push(input.currency);
      sets.push(`currency = $${params.length}`);
    }

    sets.push('updated_at = NOW()');
    params.push(id);

    const result = await this.db.query<EventRow>(
      `UPDATE events
       SET ${sets.join(', ')}
       WHERE id = $${params.length}
       RETURNING ${EVENT_COLUMNS}`,
      params
    );
    return result.rows[0] ?? null;
  }

  async addSeats(id: string, seats: number): Promise<EventRow | null> {
    const result = await this.db.query<EventRow>(
      `UPDATE events
       SET available_seats = available_seats + $1,
           updated_at = NOW()
       WHERE id = $2
       RETURNING ${EVENT_COLUMNS}`,
      [seats, id]
    );
    return result.rows[0] ?? null;
  }

  async hasBookingHistory(eventId: string): Promise<boolean> {
    const result = await this.db.query<{ exists: boolean }>(
      `SELECT EXISTS(SELECT 1 FROM bookings WHERE event_id = $1) AS exists`,
      [eventId]
    );
    return Boolean(result.rows[0]?.exists);
  }

  async delete(id: string): Promise<boolean> {
    const result = await this.db.query(
      'DELETE FROM events WHERE id = $1',
      [id]
    );
    return (result.rowCount ?? 0) > 0;
  }
}

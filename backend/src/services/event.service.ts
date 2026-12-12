import { Pool } from 'pg';
import { badRequest, conflict, notFound } from '../middleware/errorHandler.js';
import { EventDto, EventRepository, toEventDto } from '../repositories/event.repository.js';
import {
  AddSeatsInput,
  CreateEventInput,
  SearchEventsInput,
  UpdateEventInput,
} from '../validators/event.validators.js';

/**
 * Coordinates event creation, filtering, metadata updates, capacity additions, and deletion guards.
 */
export class EventService {
  private readonly events: EventRepository;

  constructor(pool: Pool) {
    this.events = new EventRepository(pool);
  }

  /** Creates a new event while enforcing case-insensitive unique event codes. */
  async createEvent(input: CreateEventInput): Promise<EventDto> {
    const existing = await this.events.findByEventCode(input.eventCode);
    if (existing) {
      throw conflict(
        `An event with code "${input.eventCode}" already exists.`,
        'DUPLICATE_EVENT_CODE'
      );
    }

    const row = await this.events.create(input);
    return toEventDto(row);
  }

  async listUpcomingEvents(): Promise<EventDto[]> {
    const rows = await this.events.listUpcoming();
    return rows.map(toEventDto);
  }

  async searchEvents(filters: SearchEventsInput): Promise<EventDto[]> {
    const rows = await this.events.search(filters);
    return rows.map(toEventDto);
  }

  async getEventById(id: string): Promise<EventDto> {
    const row = await this.events.findById(id);
    if (!row) {
      throw notFound('Event not found.');
    }
    return toEventDto(row);
  }

  async updateEvent(id: string, input: UpdateEventInput): Promise<EventDto> {
    const existing = await this.events.findById(id);
    if (!existing) {
      throw notFound('Event not found.');
    }

    if (input.eventDate !== undefined) {
      const nextTs = Date.parse(input.eventDate);
      const existingTs = existing.event_date.getTime();
      // Reject moving an event to a past timestamp while still allowing unrelated edits on already-started events
      if (nextTs !== existingTs && nextTs <= Date.now()) {
        throw badRequest('Event date and time must be in the future.');
      }
    }

    if (input.eventCode !== undefined) {
      const codeConflict = await this.events.findByEventCode(input.eventCode, id);
      if (codeConflict) {
        throw conflict(
          `An event with code "${input.eventCode}" already exists.`,
          'DUPLICATE_EVENT_CODE'
        );
      }
    }

    const updated = await this.events.update(id, input);
    if (!updated) {
      throw notFound('Event not found.');
    }
    return toEventDto(updated);
  }

  async addSeats(id: string, input: AddSeatsInput): Promise<EventDto> {
    const updated = await this.events.addSeats(id, input.seats);
    if (!updated) {
      throw notFound('Event not found.');
    }
    return toEventDto(updated);
  }

  /**
   * Deletes an event only if it has zero booking history; events with confirmed or
   * cancelled bookings are preserved for audit accuracy.
   */
  async deleteEvent(id: string): Promise<void> {
    const existing = await this.events.findById(id);
    if (!existing) {
      throw notFound('Event not found.');
    }

    const hasBookings = await this.events.hasBookingHistory(id);
    if (hasBookings) {
      throw conflict(
        'Cannot delete an event that has booking history.',
        'EVENT_HAS_BOOKINGS'
      );
    }

    await this.events.delete(id);
  }
}

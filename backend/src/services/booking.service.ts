import { Pool } from 'pg';
import { withTransaction } from '../db/pool.js';
import { conflict, forbidden, notFound } from '../middleware/errorHandler.js';
import {
  BookingDto,
  BookingRepository,
  toBookingDto,
} from '../repositories/booking.repository.js';

/**
 * Manages atomic ticket reservations, user booking history, and pre-start cancellations.
 */
export class BookingService {
  private readonly bookings: BookingRepository;

  constructor(private readonly pool: Pool) {
    this.bookings = new BookingRepository(pool);
  }

  /**
   * Reserves `tickets` seats for `eventId` inside an atomic transaction.
   * Locks the event row (`FOR UPDATE`) to prevent overselling under concurrency and
   * snapshots unit price, total price, and currency at booking time.
   */
  async bookTickets(
    userId: string,
    eventId: string,
    tickets: number
  ): Promise<BookingDto> {
    return withTransaction(this.pool, async (client) => {
      const event = await this.bookings.lockEventForBooking(client, eventId);
      if (!event) {
        throw notFound('Event not found.');
      }

      if (new Date(event.event_date).getTime() <= Date.now()) {
        throw conflict(
          'Cannot book tickets for an event that has already started.',
          'EVENT_ALREADY_STARTED'
        );
      }

      if (event.available_seats < tickets) {
        throw conflict('Not enough available seats.', 'INSUFFICIENT_SEATS');
      }

      const remainingSeats = await this.bookings.decrementSeatsIfAvailable(
        client,
        eventId,
        tickets
      );
      if (remainingSeats === null) {
        throw conflict('Not enough available seats.', 'INSUFFICIENT_SEATS');
      }

      // Perform integer-cent arithmetic so booking totals never drift due to binary floats
      const unitPriceCents = Math.round(Number(event.ticket_price) * 100);
      const totalPriceCents = unitPriceCents * tickets;
      const unitPrice = (unitPriceCents / 100).toFixed(2);
      const totalPrice = (totalPriceCents / 100).toFixed(2);

      const bookingRow = await this.bookings.createBooking(client, {
        userId,
        eventId,
        tickets,
        unitPrice,
        totalPrice,
        currency: event.currency,
      });

      return toBookingDto({
        ...bookingRow,
        event_code: event.event_code,
        event_name: event.name,
        event_venue: event.venue,
        event_category: event.category,
        event_date: event.event_date,
        event_ticket_price: event.ticket_price,
        event_currency: event.currency,
        event_available_seats: remainingSeats,
      });
    });
  }

  async getMyBookings(userId: string): Promise<BookingDto[]> {
    const rows = await this.bookings.findByUserId(userId);
    return rows.map(toBookingDto);
  }

  /**
   * Cancels a confirmed booking before the event starts and restores seats atomically.
   * Uses `FOR UPDATE OF b, e` to guard against concurrent double-cancellation.
   */
  async cancelBooking(userId: string, bookingId: string): Promise<BookingDto> {
    return withTransaction(this.pool, async (client) => {
      const locked = await this.bookings.lockBookingForCancellation(client, bookingId);
      if (!locked) {
        throw notFound('Booking not found.');
      }

      if (locked.user_id !== userId) {
        throw forbidden('Only the booking owner can cancel this booking.');
      }

      if (locked.status === 'cancelled') {
        throw conflict('Booking has already been cancelled.', 'BOOKING_ALREADY_CANCELLED');
      }

      if (new Date(locked.event_date).getTime() <= Date.now()) {
        throw conflict(
          'Cannot cancel a booking after the event has started.',
          'EVENT_ALREADY_STARTED'
        );
      }

      const { cancelled_at } = await this.bookings.markCancelled(client, bookingId);
      const updatedSeats = await this.bookings.restoreSeats(
        client,
        locked.event_id,
        locked.tickets
      );

      return toBookingDto({
        ...locked,
        status: 'cancelled',
        cancelled_at,
        event_available_seats: updatedSeats,
      });
    });
  }
}

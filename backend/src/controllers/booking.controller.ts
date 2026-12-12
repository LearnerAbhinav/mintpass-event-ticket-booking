import { NextFunction, Request, Response } from 'express';
import { unauthorized } from '../middleware/errorHandler.js';
import { BookingService } from '../services/booking.service.js';
import {
  bookingIdParamSchema,
  createBookingSchema,
} from '../validators/booking.validators.js';
import { eventIdParamSchema } from '../validators/event.validators.js';

/** Handles authenticated user booking, listing, and cancellation HTTP requests. */
export class BookingController {
  constructor(private readonly bookingService: BookingService) {}

  book = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        throw unauthorized();
      }
      const { id: eventId } = eventIdParamSchema.parse(req.params);
      const { tickets } = createBookingSchema.parse(req.body);
      const booking = await this.bookingService.bookTickets(req.user.id, eventId, tickets);
      res.status(201).json({ booking });
    } catch (error) {
      next(error);
    }
  };

  myBookings = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        throw unauthorized();
      }
      const bookings = await this.bookingService.getMyBookings(req.user.id);
      res.status(200).json({ bookings });
    } catch (error) {
      next(error);
    }
  };

  cancel = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        throw unauthorized();
      }
      const { id: bookingId } = bookingIdParamSchema.parse(req.params);
      const booking = await this.bookingService.cancelBooking(req.user.id, bookingId);
      res.status(200).json({ booking });
    } catch (error) {
      next(error);
    }
  };
}

import { RequestHandler, Router } from 'express';
import { BookingController } from '../controllers/booking.controller.js';

/** Registers JWT-protected user booking endpoints (`/me` and `/:id/cancel`). */
export function createBookingRouter(
  controller: BookingController,
  authenticate: RequestHandler
): Router {
  const router = Router();

  router.get('/me', authenticate, controller.myBookings);
  router.post('/:id/cancel', authenticate, controller.cancel);

  return router;
}

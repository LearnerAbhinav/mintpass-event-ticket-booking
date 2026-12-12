import { RequestHandler, Router } from 'express';
import { BookingController } from '../controllers/booking.controller.js';

export function createBookingRouter(
  controller: BookingController,
  authenticate: RequestHandler
): Router {
  const router = Router();

  router.get('/me', authenticate, controller.myBookings);
  router.post('/:id/cancel', authenticate, controller.cancel);

  return router;
}

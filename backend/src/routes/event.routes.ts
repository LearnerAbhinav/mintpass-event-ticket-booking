import { RequestHandler, Router } from 'express';
import { BookingController } from '../controllers/booking.controller.js';
import { EventController } from '../controllers/event.controller.js';

/**
 * Registers event discovery, admin management, and ticket booking routes.
 * All event routes require JWT authentication (`Events (Protected)`), and
 * write/capacity endpoints additionally enforce `requireAdmin`.
 */
export function createEventRouter(
  controller: EventController,
  bookingController: BookingController,
  authenticate: RequestHandler,
  requireAdmin: RequestHandler
): Router {
  const router = Router();

  router.get('/', authenticate, controller.listUpcoming);
  router.get('/search', authenticate, controller.search);
  router.get('/:id', authenticate, controller.getById);

  router.post('/', authenticate, requireAdmin, controller.create);
  router.put('/:id', authenticate, requireAdmin, controller.update);
  router.delete('/:id', authenticate, requireAdmin, controller.delete);
  router.post('/:id/add-seats', authenticate, requireAdmin, controller.addSeats);
  router.post('/:id/book', authenticate, bookingController.book);

  return router;
}

import cors from 'cors';
import express, { Express } from 'express';
import { Pool } from 'pg';
import { AppConfig, loadConfig, parseCorsOrigins } from './config/env.js';
import { AuthController } from './controllers/auth.controller.js';
import { BookingController } from './controllers/booking.controller.js';
import { EventController } from './controllers/event.controller.js';
import { createAuthMiddleware } from './middleware/auth.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import { createAuthRouter } from './routes/auth.routes.js';
import { createBookingRouter } from './routes/booking.routes.js';
import { createEventRouter } from './routes/event.routes.js';
import { AuthService } from './services/auth.service.js';
import { BookingService } from './services/booking.service.js';
import { EventService } from './services/event.service.js';

/**
 * Constructs and configures the Express application without binding a network port,
 * allowing both `server.ts` and Supertest integration suites to share identical wiring.
 */
export function createApp(pool: Pool, customConfig?: AppConfig): Express {
  const config = customConfig ?? loadConfig();
  const app = express();

  app.use(
    cors({
      origin: parseCorsOrigins(config.corsOrigin),
      credentials: true,
    })
  );
  app.use(express.json());

  // Lightweight liveness check without querying PostgreSQL (safe for frequent keep-alive pings).
  app.get('/api/ping', (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  // Full readiness probe verifying live PostgreSQL connectivity before reporting healthy.
  app.get('/api/health', async (_req, res, next) => {
    try {
      await pool.query('SELECT 1');
      res.status(200).json({ status: 'ok' });
    } catch (error) {
      next(error);
    }
  });

  const { authenticate, requireAdmin } = createAuthMiddleware(config.jwtSecret);

  const authService = new AuthService(pool, config.jwtSecret, config.jwtExpiresIn);
  const authController = new AuthController(authService, config.allowDemoLogin);

  const eventService = new EventService(pool);
  const eventController = new EventController(eventService);

  const bookingService = new BookingService(pool);
  const bookingController = new BookingController(bookingService);

  app.use('/api/auth', createAuthRouter(authController));
  app.use(
    '/api/events',
    createEventRouter(eventController, bookingController, authenticate, requireAdmin)
  );
  app.use('/api/bookings', createBookingRouter(bookingController, authenticate));

  // Fall through unmatched paths to the centralized error formatter as 404 JSON.
  app.use((_req, _res, next) => {
    next(notFound('Route not found.'));
  });

  app.use(errorHandler);
  return app;
}

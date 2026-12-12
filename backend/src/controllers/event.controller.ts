import { NextFunction, Request, Response } from 'express';
import { EventService } from '../services/event.service.js';
import {
  addSeatsSchema,
  createEventSchema,
  eventIdParamSchema,
  searchEventsSchema,
  updateEventSchema,
} from '../validators/event.validators.js';

/** Handles HTTP requests for event browsing, search, and admin event management. */
export class EventController {
  constructor(private readonly eventService: EventService) {}

  create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const input = createEventSchema.parse(req.body);
      const event = await this.eventService.createEvent(input);
      res.status(201).json({ event });
    } catch (error) {
      next(error);
    }
  };

  listUpcoming = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const events = await this.eventService.listUpcomingEvents();
      res.status(200).json({ events });
    } catch (error) {
      next(error);
    }
  };

  search = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const filters = searchEventsSchema.parse(req.query);
      const events = await this.eventService.searchEvents(filters);
      res.status(200).json({ events });
    } catch (error) {
      next(error);
    }
  };

  getById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = eventIdParamSchema.parse(req.params);
      const event = await this.eventService.getEventById(id);
      res.status(200).json({ event });
    } catch (error) {
      next(error);
    }
  };

  update = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = eventIdParamSchema.parse(req.params);
      const input = updateEventSchema.parse(req.body);
      const event = await this.eventService.updateEvent(id, input);
      res.status(200).json({ event });
    } catch (error) {
      next(error);
    }
  };

  addSeats = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = eventIdParamSchema.parse(req.params);
      const input = addSeatsSchema.parse(req.body);
      const event = await this.eventService.addSeats(id, input);
      res.status(200).json({ event });
    } catch (error) {
      next(error);
    }
  };

  delete = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = eventIdParamSchema.parse(req.params);
      await this.eventService.deleteEvent(id);
      res.status(200).json({ message: 'Event deleted successfully.' });
    } catch (error) {
      next(error);
    }
  };
}

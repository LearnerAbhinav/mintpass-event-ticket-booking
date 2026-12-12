import { z } from 'zod';

export const bookingIdParamSchema = z.object({
  id: z.string().uuid('Invalid booking ID format.'),
});

export const createBookingSchema = z.object({
  tickets: z
    .number({ invalid_type_error: 'Ticket count must be a number.' })
    .int('Ticket count must be a whole number.')
    .min(1, 'Must book at least 1 ticket.'),
});

export type CreateBookingInput = z.infer<typeof createBookingSchema>;

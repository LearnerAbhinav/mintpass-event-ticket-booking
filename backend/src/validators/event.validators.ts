import { z } from 'zod';

export const SUPPORTED_CURRENCIES = ['USD', 'INR', 'EUR', 'GBP'] as const;
export type SupportedCurrency = (typeof SUPPORTED_CURRENCIES)[number];

const isoDateSchema = z
  .string()
  .trim()
  .refine((val) => !Number.isNaN(Date.parse(val)), {
    message: 'Must be a valid date/time string.',
  });

const currencySchema = z.preprocess(
  (val) => (typeof val === 'string' ? val.trim().toUpperCase() : val),
  z.enum(SUPPORTED_CURRENCIES, {
    errorMap: () => ({
      message: `Currency must be one of: ${SUPPORTED_CURRENCIES.join(', ')}.`,
    }),
  })
);

export const eventIdParamSchema = z.object({
  id: z.string().uuid('Invalid event ID format.'),
});

/** Validates admin event creation; enforces future `eventDate` and non-negative price/seats. */
export const createEventSchema = z.object({
  eventCode: z
    .string()
    .trim()
    .min(1, 'Event code is required.')
    .max(50, 'Event code must be at most 50 characters.'),
  name: z
    .string()
    .trim()
    .min(1, 'Event name is required.')
    .max(200, 'Event name must be at most 200 characters.'),
  venue: z
    .string()
    .trim()
    .min(1, 'Venue is required.')
    .max(200, 'Venue must be at most 200 characters.'),
  category: z
    .string()
    .trim()
    .min(1, 'Category is required.')
    .max(100, 'Category must be at most 100 characters.'),
  eventDate: isoDateSchema.refine((val) => Date.parse(val) > Date.now(), {
    message: 'Event date and time must be in the future.',
  }),
  ticketPrice: z
    .number({ invalid_type_error: 'Ticket price must be a number.' })
    .finite('Ticket price must be finite.')
    .min(0, 'Ticket price cannot be negative.'),
  currency: currencySchema.optional().default('USD'),
  availableSeats: z
    .number({ invalid_type_error: 'Available seats must be a number.' })
    .int('Available seats must be a whole number.')
    .min(0, 'Available seats cannot be negative.'),
});

/**
 * Validates admin metadata updates.
 * Rejects direct `availableSeats` edits so seat counts only change via bookings, cancellations, or `add-seats`.
 */
export const updateEventSchema = z
  .object({
    eventCode: z.string().trim().min(1).max(50).optional(),
    name: z.string().trim().min(1).max(200).optional(),
    venue: z.string().trim().min(1).max(200).optional(),
    category: z.string().trim().min(1).max(100).optional(),
    eventDate: isoDateSchema.optional(),
    ticketPrice: z.number().finite().min(0, 'Ticket price cannot be negative.').optional(),
    currency: currencySchema.optional(),
    availableSeats: z.unknown().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.availableSeats !== undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['availableSeats'],
        message:
          'Available seats cannot be modified directly via update; use booking, cancellation, or add-seats.',
      });
    }
    const hasUpdatableField =
      data.eventCode !== undefined ||
      data.name !== undefined ||
      data.venue !== undefined ||
      data.category !== undefined ||
      data.eventDate !== undefined ||
      data.ticketPrice !== undefined ||
      data.currency !== undefined;

    if (!hasUpdatableField) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'At least one updatable field must be provided.',
      });
    }
  });

export const addSeatsSchema = z.object({
  seats: z
    .number({ invalid_type_error: 'Seats must be a number.' })
    .int('Seats must be a whole number.')
    .min(1, 'Must add at least 1 seat.'),
});

const optionalNumberParam = z.preprocess((val) => {
  if (val === undefined || val === null || val === '') return undefined;
  const num = Number(val);
  return num;
}, z.number().finite().min(0).optional());

const optionalDateParam = z.preprocess((val) => {
  if (val === undefined || val === null || val === '') return undefined;
  return String(val).trim();
}, isoDateSchema.optional());

/** Validates query filters for `GET /api/events/search` including price and date-range ordering. */
export const searchEventsSchema = z
  .object({
    q: z.string().trim().optional(),
    name: z.string().trim().optional(),
    venue: z.string().trim().optional(),
    category: z.string().trim().optional(),
    startDate: optionalDateParam,
    endDate: optionalDateParam,
    minPrice: optionalNumberParam,
    maxPrice: optionalNumberParam,
    currency: z.preprocess(
      (val) => (val === undefined || val === null || val === '' ? undefined : val),
      currencySchema.optional()
    ),
    includePast: z
      .enum(['true', 'false'])
      .optional()
      .transform((val) => val === 'true'),
  })
  .superRefine((data, ctx) => {
    if (
      data.minPrice !== undefined &&
      data.maxPrice !== undefined &&
      data.minPrice > data.maxPrice
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['minPrice'],
        message: 'minPrice cannot be greater than maxPrice.',
      });
    }
    if (
      data.startDate !== undefined &&
      data.endDate !== undefined &&
      Date.parse(data.startDate) > Date.parse(data.endDate)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['startDate'],
        message: 'startDate cannot be after endDate.',
      });
    }
  });

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = Omit<z.infer<typeof updateEventSchema>, 'availableSeats'>;
export type AddSeatsInput = z.infer<typeof addSeatsSchema>;
export type SearchEventsInput = z.infer<typeof searchEventsSchema>;

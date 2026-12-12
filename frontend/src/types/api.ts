/** Role assigned to an authenticated MintPass account. */
export type UserRole = 'user' | 'admin';

/** Currencies supported by backend event pricing and booking snapshots. */
export type SupportedCurrency = 'USD' | 'INR' | 'EUR' | 'GBP';

/** Public user profile returned by `/api/auth/*` endpoints. */
export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt: string;
}

/** JWT + user payload returned upon login, registration, or demo sign-in. */
export interface AuthResponse {
  token: string;
  user: User;
}

/** Event record returned by `/api/events/*` endpoints (dates are ISO-8601 UTC). */
export interface EventItem {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  eventDate: string;
  ticketPrice: number;
  currency: SupportedCurrency;
  availableSeats: number;
  createdAt: string;
  updatedAt: string;
}

export type BookingStatus = 'confirmed' | 'cancelled';

/** Booking record including the booking-time price/currency snapshot and joined event summary. */
export interface BookingItem {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  unitPrice: number;
  totalPrice: number;
  currency: SupportedCurrency;
  status: BookingStatus;
  bookedAt: string;
  cancelledAt: string | null;
  event: {
    id: string;
    eventCode: string;
    name: string;
    venue: string;
    category: string;
    eventDate: string;
    ticketPrice: number;
    currency: SupportedCurrency;
    availableSeats: number;
  };
}

export interface EventSearchFilters {
  name?: string;
  venue?: string;
  category?: string;
  startDate?: string;
  endDate?: string;
  minPrice?: string;
  maxPrice?: string;
  currency?: SupportedCurrency | '';
  includePast?: boolean;
}

export interface CreateEventPayload {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  eventDate: string;
  ticketPrice: number;
  currency: SupportedCurrency;
  availableSeats: number;
}

export interface UpdateEventPayload {
  eventCode?: string;
  name?: string;
  venue?: string;
  category?: string;
  eventDate?: string;
  ticketPrice?: number;
  currency?: SupportedCurrency;
}

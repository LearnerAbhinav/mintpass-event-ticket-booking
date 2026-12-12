export type UserRole = 'user' | 'admin';

export type SupportedCurrency = 'USD' | 'INR' | 'EUR' | 'GBP';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}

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

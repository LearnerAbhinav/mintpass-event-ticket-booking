import {
  AuthResponse,
  BookingItem,
  CreateEventPayload,
  EventItem,
  EventSearchFilters,
  UpdateEventPayload,
} from '../types/api';
import { parseDisplayDateTimeToIso } from './format';

/** Typed HTTP error raised when the MintPass API responds with a non-2xx status. */
export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: Array<{ path: string; message: string }>;

  constructor(
    status: number,
    code: string,
    message: string,
    details?: Array<{ path: string; message: string }>
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

/**
 * Resolves the API base path: defaults to `/api` (Vite dev proxy) locally,
 * or normalizes a deployed backend URL so `/api` is never omitted or duplicated.
 */
export function resolveApiBase(rawBaseUrl?: string): string {
  const trimmed = rawBaseUrl?.trim().replace(/\/+$/, '');
  if (!trimmed) {
    return '/api';
  }
  return trimmed.endsWith('/api') ? trimmed : `${trimmed}/api`;
}

const API_BASE = resolveApiBase(import.meta.env.VITE_API_BASE_URL);

/** Sends an authenticated or public JSON request to the backend and maps errors to `ApiError`. */
async function request<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const isJson = response.headers.get('content-type')?.includes('application/json');
  const data = isJson ? await response.json().catch(() => null) : null;

  if (!response.ok) {
    throw new ApiError(
      response.status,
      data?.code ?? 'REQUEST_FAILED',
      data?.message ?? `Request failed with status ${response.status}.`,
      data?.details
    );
  }

  return data as T;
}

export const api = {
  register(payload: { name: string; email: string; password: string }) {
    return request<AuthResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  login(payload: { email: string; password: string }) {
    return request<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  demoLogin(role: 'user' | 'admin' = 'user') {
    return request<AuthResponse>('/auth/demo', {
      method: 'POST',
      body: JSON.stringify({ role }),
    });
  },

  async listUpcomingEvents(token: string): Promise<EventItem[]> {
    const res = await request<{ events: EventItem[] }>('/events', {}, token);
    return res.events;
  },

  async searchEvents(filters: EventSearchFilters, token: string): Promise<EventItem[]> {
    const params = new URLSearchParams();
    if (filters.name?.trim()) params.set('name', filters.name.trim());
    if (filters.venue?.trim()) params.set('venue', filters.venue.trim());
    if (filters.category?.trim()) params.set('category', filters.category.trim());
    if (filters.startDate) {
      params.set('startDate', parseDisplayDateTimeToIso(filters.startDate));
    }
    if (filters.endDate) {
      params.set('endDate', parseDisplayDateTimeToIso(filters.endDate));
    }
    if (filters.minPrice !== undefined && filters.minPrice !== '') {
      params.set('minPrice', filters.minPrice);
    }
    if (filters.maxPrice !== undefined && filters.maxPrice !== '') {
      params.set('maxPrice', filters.maxPrice);
    }
    if (filters.currency) {
      params.set('currency', filters.currency);
    }
    if (filters.includePast) {
      params.set('includePast', 'true');
    }

    const query = params.toString();
    const res = await request<{ events: EventItem[] }>(
      query ? `/events/search?${query}` : '/events/search',
      {},
      token
    );
    return res.events;
  },

  async getEvent(id: string, token: string): Promise<EventItem> {
    const res = await request<{ event: EventItem }>(`/events/${id}`, {}, token);
    return res.event;
  },

  async createEvent(token: string, payload: CreateEventPayload): Promise<EventItem> {
    const res = await request<{ event: EventItem }>(
      '/events',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      token
    );
    return res.event;
  },

  async updateEvent(
    token: string,
    id: string,
    payload: UpdateEventPayload
  ): Promise<EventItem> {
    const res = await request<{ event: EventItem }>(
      `/events/${id}`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      },
      token
    );
    return res.event;
  },

  async addEventSeats(token: string, id: string, seats: number): Promise<EventItem> {
    const res = await request<{ event: EventItem }>(
      `/events/${id}/add-seats`,
      {
        method: 'POST',
        body: JSON.stringify({ seats }),
      },
      token
    );
    return res.event;
  },

  async deleteEvent(token: string, id: string): Promise<void> {
    await request<{ message: string }>(
      `/events/${id}`,
      {
        method: 'DELETE',
      },
      token
    );
  },

  async bookTickets(token: string, eventId: string, tickets: number): Promise<BookingItem> {
    const res = await request<{ booking: BookingItem }>(
      `/events/${eventId}/book`,
      {
        method: 'POST',
        body: JSON.stringify({ tickets }),
      },
      token
    );
    return res.booking;
  },

  async getMyBookings(token: string): Promise<BookingItem[]> {
    const res = await request<{ bookings: BookingItem[] }>('/bookings/me', {}, token);
    return res.bookings;
  },

  async cancelBooking(token: string, bookingId: string): Promise<BookingItem> {
    const res = await request<{ booking: BookingItem }>(
      `/bookings/${bookingId}/cancel`,
      {
        method: 'POST',
      },
      token
    );
    return res.booking;
  },
};

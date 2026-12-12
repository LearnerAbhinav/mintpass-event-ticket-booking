import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../context/AuthContext';
import { api } from '../lib/api';
import { BookingItem } from '../types/api';
import { MyBookingsView } from './MyBookingsView';

function seedAuthStorage(role: 'user' | 'admin' = 'user') {
  localStorage.setItem(
    'mintpass_auth',
    JSON.stringify({
      token: 'fake-jwt-token',
      user: {
        id: 'u-1',
        name: 'Test User',
        email: 'user@example.com',
        role,
        createdAt: '2026-12-12T00:00:00.000Z',
      },
    })
  );
}

const sampleBookings: BookingItem[] = [
  {
    id: 'b-1',
    userId: 'u-1',
    eventId: 'e-1',
    tickets: 2,
    unitPrice: 45,
    totalPrice: 90,
    currency: 'USD',
    status: 'confirmed',
    bookedAt: '2026-12-12T05:00:00.000Z',
    cancelledAt: null,
    event: {
      id: 'e-1',
      eventCode: 'JAZZ-EVE-09',
      name: 'Acoustic Jazz Under the Canopy',
      venue: 'Botanical Amphitheater, Austin',
      category: 'Music',
      eventDate: '2027-01-11T01:30:00.000Z', // 7:00 AM IST
      ticketPrice: 99,
      currency: 'EUR',
      availableSeats: 118,
    },
  },
  {
    id: 'b-2',
    userId: 'u-1',
    eventId: 'e-2',
    tickets: 1,
    unitPrice: 2499,
    totalPrice: 2499,
    currency: 'INR',
    status: 'cancelled',
    bookedAt: '2026-12-11T05:00:00.000Z',
    cancelledAt: '2026-12-11T06:00:00.000Z',
    event: {
      id: 'e-2',
      eventCode: 'CRAFT-2027',
      name: 'Software Craftsmanship & TDD Summit',
      venue: 'Incubyte Innovation Hall, Bengaluru',
      category: 'Conference',
      eventDate: '2026-12-26T04:30:00.000Z',
      ticketPrice: 2499,
      currency: 'INR',
      availableSeats: 185,
    },
  },
];

describe('MyBookingsView', () => {
  beforeEach(() => {
    localStorage.clear();
    seedAuthStorage('user');
    vi.restoreAllMocks();
  });

  it('displays booking-time price/currency, IST event date, and requires confirmation to cancel', async () => {
    vi.spyOn(api, 'getMyBookings').mockResolvedValue(sampleBookings);
    const cancelSpy = vi.spyOn(api, 'cancelBooking').mockResolvedValue({
      ...sampleBookings[0]!,
      status: 'cancelled',
      cancelledAt: '2026-12-12T06:00:00.000Z',
    });

    const onCancelled = vi.fn();

    render(
      <AuthProvider>
        <MyBookingsView onBrowseEvents={vi.fn()} onBookingCancelled={onCancelled} />
      </AuthProvider>
    );

    expect(await screen.findByText('Acoustic Jazz Under the Canopy')).toBeInTheDocument();
    // Preserves booking-time USD ($45.00 / $90.00) even though event.currency changed to EUR
    expect(screen.getByText(/2 × \$45\.00/)).toBeInTheDocument();
    expect(screen.getByText('$90.00')).toBeInTheDocument();
    expect(screen.getByText(/Mon, Jan 11, 2027, 7:00 AM IST/)).toBeInTheDocument();

    // Only 1 Cancel booking button (cancelled booking has none)
    const cancelButtons = screen.getAllByRole('button', { name: /cancel booking/i });
    expect(cancelButtons).toHaveLength(1);

    fireEvent.click(cancelButtons[0]!);
    expect(screen.getByText(/cancel 2 tickets and restore seats/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /confirm cancellation/i }));

    await waitFor(() => {
      expect(cancelSpy).toHaveBeenCalledWith('fake-jwt-token', 'b-1');
    });
    expect(onCancelled).toHaveBeenCalledTimes(1);
    expect(await screen.findByText(/restored 2 seats/i)).toBeInTheDocument();
  });
});

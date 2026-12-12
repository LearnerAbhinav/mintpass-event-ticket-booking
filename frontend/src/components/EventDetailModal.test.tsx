import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../context/AuthContext';
import { api } from '../lib/api';
import { EventItem } from '../types/api';
import { EventDetailModal } from './EventDetailModal';

const upcomingEvent: EventItem = {
  id: 'evt-1',
  eventCode: 'CRAFT-2027',
  name: 'Software Craftsmanship & TDD Summit',
  venue: 'Incubyte Innovation Hall, Bengaluru',
  category: 'Conference',
  eventDate: '2027-01-15T04:30:00.000Z',
  ticketPrice: 2499,
  currency: 'INR',
  availableSeats: 5,
  createdAt: '2026-12-12T00:00:00.000Z',
  updatedAt: '2026-12-12T00:00:00.000Z',
};

describe('EventDetailModal', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(
      'mintpass_auth',
      JSON.stringify({
        token: 'user-jwt',
        user: {
          id: 'u-1',
          name: 'Alex',
          email: 'alex@example.com',
          role: 'user',
          createdAt: '2026-12-12T00:00:00.000Z',
        },
      })
    );
    vi.restoreAllMocks();
  });

  it('adjusts ticket quantity, computes total in event currency, and confirms booking', async () => {
    const bookSpy = vi.spyOn(api, 'bookTickets').mockResolvedValue({
      id: 'b-99',
      userId: 'u-1',
      eventId: 'evt-1',
      tickets: 2,
      unitPrice: 2499,
      totalPrice: 4998,
      currency: 'INR',
      status: 'confirmed',
      bookedAt: '2026-12-12T06:00:00.000Z',
      cancelledAt: null,
      event: {
        id: 'evt-1',
        eventCode: 'CRAFT-2027',
        name: 'Software Craftsmanship & TDD Summit',
        venue: 'Incubyte Innovation Hall, Bengaluru',
        category: 'Conference',
        eventDate: '2027-01-15T04:30:00.000Z',
        ticketPrice: 2499,
        currency: 'INR',
        availableSeats: 3,
      },
    });

    const onBooked = vi.fn();

    render(
      <AuthProvider>
        <EventDetailModal
          event={upcomingEvent}
          onClose={vi.fn()}
          onBooked={onBooked}
          onOpenAuth={vi.fn()}
          onGoToBookings={vi.fn()}
        />
      </AuthProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: /increase ticket count/i }));
    expect(screen.getByText('₹4,998.00')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /confirm booking/i }));

    await waitFor(() => {
      expect(bookSpy).toHaveBeenCalledWith('user-jwt', 'evt-1', 2);
    });
    expect(onBooked).toHaveBeenCalledTimes(1);
    expect(await screen.findByText(/booking confirmed!/i)).toBeInTheDocument();
  });
});

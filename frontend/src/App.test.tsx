import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { api } from './lib/api';

describe('App event auth gating', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('prompts unauthenticated visitors to sign in without calling protected /api/events', () => {
    const listSpy = vi.spyOn(api, 'listUpcomingEvents');
    render(<App />);

    expect(
      screen.getByText(/sign in to browse and book upcoming events/i)
    ).toBeInTheDocument();
    expect(listSpy).not.toHaveBeenCalled();
  });

  it('fetches upcoming events with JWT token when authenticated', async () => {
    localStorage.setItem(
      'mintpass_auth',
      JSON.stringify({
        token: 'user-jwt-123',
        user: {
          id: 'u-1',
          name: 'Alex',
          email: 'alex@example.com',
          role: 'user',
          createdAt: '2026-12-12T00:00:00.000Z',
        },
      })
    );

    const listSpy = vi.spyOn(api, 'listUpcomingEvents').mockResolvedValue([
      {
        id: 'evt-1',
        eventCode: 'CRAFT-2027',
        name: 'Software Craftsmanship & TDD Summit',
        venue: 'Bengaluru',
        category: 'Conference',
        eventDate: '2027-01-15T04:30:00.000Z',
        ticketPrice: 2499,
        currency: 'INR',
        availableSeats: 50,
        createdAt: '2026-12-12T00:00:00.000Z',
        updatedAt: '2026-12-12T00:00:00.000Z',
      },
    ]);

    render(<App />);

    await waitFor(() => {
      expect(listSpy).toHaveBeenCalledWith('user-jwt-123');
    });
    expect(
      await screen.findByText('Software Craftsmanship & TDD Summit')
    ).toBeInTheDocument();
  });
});

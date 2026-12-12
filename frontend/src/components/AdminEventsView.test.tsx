import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../context/AuthContext';
import { api, ApiError } from '../lib/api';
import { EventItem } from '../types/api';
import { AdminEventsView } from './AdminEventsView';

function seedAdminStorage() {
  localStorage.setItem(
    'mintpass_auth',
    JSON.stringify({
      token: 'admin-jwt-token',
      user: {
        id: 'admin-1',
        name: 'Admin User',
        email: 'admin@mintpass.local',
        role: 'admin',
        createdAt: '2026-12-12T00:00:00.000Z',
      },
    })
  );
}

const sampleEvent: EventItem = {
  id: 'evt-admin-1',
  eventCode: 'PG-LOCK-101',
  name: 'PostgreSQL Concurrency Deep Dive',
  venue: 'Mint Auditorium, Pune',
  category: 'Workshop',
  eventDate: '2027-01-02T09:00:00.000Z',
  ticketPrice: 1499,
  currency: 'INR',
  availableSeats: 40,
  createdAt: '2026-12-12T00:00:00.000Z',
  updatedAt: '2026-12-12T00:00:00.000Z',
};

describe('AdminEventsView', () => {
  beforeEach(() => {
    localStorage.clear();
    seedAdminStorage();
    vi.restoreAllMocks();
  });

  it('requires confirmation before deleting and shows backend 409 conflict inline', async () => {
    vi.spyOn(api, 'searchEvents').mockResolvedValue([sampleEvent]);
    const deleteSpy = vi
      .spyOn(api, 'deleteEvent')
      .mockRejectedValue(
        new ApiError(409, 'EVENT_HAS_BOOKINGS', 'Cannot delete an event that has booking history.')
      );

    render(
      <AuthProvider>
        <AdminEventsView onEventsChanged={vi.fn()} />
      </AuthProvider>
    );

    expect(await screen.findByText('PostgreSQL Concurrency Deep Dive')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^delete$/i }));
    fireEvent.click(screen.getByRole('button', { name: /confirm delete/i }));

    await waitFor(() => {
      expect(deleteSpy).toHaveBeenCalledWith('admin-jwt-token', 'evt-admin-1');
    });
    expect(
      await screen.findByText('Cannot delete an event that has booking history.')
    ).toBeInTheDocument();
  });

  it('displays duplicate event code API error inline on create', async () => {
    vi.spyOn(api, 'searchEvents').mockResolvedValue([]);
    vi.spyOn(api, 'createEvent').mockRejectedValue(
      new ApiError(409, 'DUPLICATE_EVENT_CODE', 'An event with code "PG-LOCK-101" already exists.')
    );

    render(
      <AuthProvider>
        <AdminEventsView onEventsChanged={vi.fn()} />
      </AuthProvider>
    );

    await screen.findByText(/no events found/i);

    fireEvent.change(screen.getByLabelText(/event code \*/i), {
      target: { value: 'PG-LOCK-101' },
    });
    fireEvent.change(screen.getByLabelText(/event name \*/i), {
      target: { value: 'Dup Event' },
    });
    fireEvent.change(screen.getByLabelText(/category \*/i), {
      target: { value: 'Workshop' },
    });
    fireEvent.change(screen.getByLabelText(/venue \*/i), {
      target: { value: 'Pune' },
    });
    fireEvent.change(screen.getByLabelText(/date & time \(ist\) \*/i), {
      target: { value: '2027-02-01T10:00' },
    });

    fireEvent.click(screen.getByRole('button', { name: /create event/i }));

    expect(
      await screen.findByText('An event with code "PG-LOCK-101" already exists.')
    ).toBeInTheDocument();
  });

  it('prevents creating an event with a past date and displays inline validation error', async () => {
    vi.spyOn(api, 'searchEvents').mockResolvedValue([]);
    const createSpy = vi.spyOn(api, 'createEvent');

    render(
      <AuthProvider>
        <AdminEventsView onEventsChanged={vi.fn()} />
      </AuthProvider>
    );

    await screen.findByText(/no events found/i);

    fireEvent.change(screen.getByLabelText(/event code \*/i), {
      target: { value: 'PAST-2020' },
    });
    fireEvent.change(screen.getByLabelText(/event name \*/i), {
      target: { value: 'Past Event' },
    });
    fireEvent.change(screen.getByLabelText(/category \*/i), {
      target: { value: 'Workshop' },
    });
    fireEvent.change(screen.getByLabelText(/venue \*/i), {
      target: { value: 'Pune' },
    });
    const createDateInput = screen.getByLabelText(/date & time \(ist\) \*/i);
    expect(createDateInput.getAttribute('min')).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
    fireEvent.change(createDateInput, {
      target: { value: '2020-01-01T10:00' },
    });

    fireEvent.click(screen.getByRole('button', { name: /create event/i }));

    expect(
      await screen.findByText('Event date and time must be in the future (IST).')
    ).toBeInTheDocument();
    expect(createSpy).not.toHaveBeenCalled();
  });

  it('allows unrelated edits on a past event while rejecting moving an event date to the past', async () => {
    const pastEvent: EventItem = {
      ...sampleEvent,
      id: 'evt-past-1',
      eventCode: 'PAST-100',
      name: 'Past Event Title',
      eventDate: '2020-05-01T04:30:00.000Z',
    };

    vi.spyOn(api, 'searchEvents').mockResolvedValue([pastEvent]);
    const updateSpy = vi.spyOn(api, 'updateEvent').mockResolvedValue({
      ...pastEvent,
      name: 'Past Event Renamed',
    });

    render(
      <AuthProvider>
        <AdminEventsView onEventsChanged={vi.fn()} />
      </AuthProvider>
    );

    expect(await screen.findByText('Past Event Title')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^edit$/i }));

    // Changing date to another past timestamp is rejected inline
    fireEvent.change(screen.getByLabelText(/^date & time \(ist\)$/i), {
      target: { value: '2020-05-02T10:00' },
    });
    fireEvent.click(screen.getByRole('button', { name: /save changes/i }));
    expect(
      await screen.findByText('Updated event date and time must be in the future (IST).')
    ).toBeInTheDocument();
    expect(updateSpy).not.toHaveBeenCalled();

    // Keeping original past date and updating name succeeds without sending eventDate
    fireEvent.change(screen.getByLabelText(/^date & time \(ist\)$/i), {
      target: { value: '2020-05-01T10:00' },
    });
    fireEvent.change(screen.getByLabelText(/^event name$/i), {
      target: { value: 'Past Event Renamed' },
    });
    fireEvent.click(screen.getByRole('button', { name: /save changes/i }));

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith('admin-jwt-token', 'evt-past-1', {
        eventCode: 'PAST-100',
        name: 'Past Event Renamed',
        venue: 'Mint Auditorium, Pune',
        category: 'Workshop',
        ticketPrice: 1499,
        currency: 'INR',
      });
    });
  });
});

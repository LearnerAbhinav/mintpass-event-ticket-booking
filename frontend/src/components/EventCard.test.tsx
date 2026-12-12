import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { EventCard } from './EventCard';
import { EventItem } from '../types/api';

function makeEvent(overrides: Partial<EventItem> = {}): EventItem {
  return {
    id: 'evt-1',
    eventCode: 'CRAFT-2027',
    name: 'Software Craftsmanship & TDD Summit',
    venue: 'Incubyte Innovation Hall, Bengaluru',
    category: 'Conference',
    eventDate: '2027-01-15T04:30:00.000Z', // 10:00 AM IST
    ticketPrice: 2499,
    currency: 'INR',
    availableSeats: 42,
    createdAt: '2026-12-12T00:00:00.000Z',
    updatedAt: '2026-12-12T00:00:00.000Z',
    ...overrides,
  };
}

describe('EventCard', () => {
  it('renders INR price, IST date/time, and triggers onSelect when bookable', () => {
    const onSelect = vi.fn();
    render(<EventCard event={makeEvent()} onSelect={onSelect} />);

    expect(screen.getByText('Software Craftsmanship & TDD Summit')).toBeInTheDocument();
    expect(screen.getByText('CRAFT-2027')).toBeInTheDocument();
    expect(screen.getByText('₹2,499.00')).toBeInTheDocument();
    expect(screen.getByText(/10:00 AM IST/)).toBeInTheDocument();
    expect(screen.getByText('42 seats available')).toBeInTheDocument();

    const bookBtn = screen.getByRole('button', { name: /book tickets/i });
    expect(bookBtn).toBeEnabled();
    fireEvent.click(bookBtn);
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it('shows a disabled Sold out button when availableSeats is 0', () => {
    render(<EventCard event={makeEvent({ availableSeats: 0, currency: 'USD', ticketPrice: 45 })} onSelect={vi.fn()} />);

    expect(screen.getByText('$45.00')).toBeInTheDocument();
    const soldOutBtn = screen.getByRole('button', { name: /sold out/i });
    expect(soldOutBtn).toBeDisabled();
  });

  it('shows a disabled Started button when the event is in the past', () => {
    render(
      <EventCard
        event={makeEvent({ eventDate: '2020-01-01T10:00:00.000Z' })}
        onSelect={vi.fn()}
      />
    );

    const startedBtn = screen.getByRole('button', { name: /started/i });
    expect(startedBtn).toBeDisabled();
  });
});

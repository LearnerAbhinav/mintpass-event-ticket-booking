import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Loader2,
  MapPin,
  Minus,
  Plus,
  Ticket,
  Users,
  X,
} from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { api, ApiError } from '../lib/api';
import { formatCurrency, formatDateTime, hasEventStarted } from '../lib/format';
import { BookingItem, EventItem } from '../types/api';

interface EventDetailModalProps {
  event: EventItem | null;
  onClose: () => void;
  onBooked: (booking: BookingItem) => void;
  onOpenAuth: (mode: 'login' | 'register') => void;
  onGoToBookings: () => void;
}

/**
 * Interactive event detail and ticket booking modal with integer-cent total preview
 * and inline confirmation state after a successful reservation.
 */
export function EventDetailModal({
  event,
  onClose,
  onBooked,
  onOpenAuth,
  onGoToBookings,
}: EventDetailModalProps) {
  const { isAuthenticated, token } = useAuth();
  const [tickets, setTickets] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<BookingItem | null>(null);

  useEffect(() => {
    setTickets(1);
    setError(null);
    setConfirmedBooking(null);
  }, [event?.id]);

  useEffect(() => {
    if (!event) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [event, onClose]);

  if (!event) return null;

  const started = hasEventStarted(event.eventDate);
  const soldOut = event.availableSeats === 0;
  const maxSelectable = Math.max(1, event.availableSeats);
  const totalEstimate = Math.round(event.ticketPrice * 100 * tickets) / 100;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!isAuthenticated || !token) {
      onOpenAuth('login');
      return;
    }

    if (!Number.isInteger(tickets) || tickets < 1) {
      setError('Please select at least 1 whole ticket.');
      return;
    }

    if (tickets > event.availableSeats) {
      setError(`Only ${event.availableSeats} seats are currently available.`);
      return;
    }

    setSubmitting(true);
    try {
      const booking = await api.bookTickets(token, event.id, tickets);
      setConfirmedBooking(booking);
      onBooked(booking);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Could not complete your booking. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-start justify-center overflow-y-auto bg-[#081d15]/60 p-4 backdrop-blur-xs sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="event-detail-title"
    >
      <div className="my-auto w-full max-w-lg rounded-2xl border border-[#d4e2d9] bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-4 rounded-t-2xl bg-[#0f3829] px-6 py-5 text-white">
          <div className="min-w-0">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-[#1a4e3a] px-2 py-0.5 font-mono text-xs font-medium text-[#cde3d6]">
                {event.eventCode}
              </span>
              <span className="rounded-full bg-[#215c45] px-2.5 py-0.5 text-xs font-semibold text-[#eaf4ee]">
                {event.category}
              </span>
            </div>
            <h2 id="event-detail-title" className="break-words text-xl font-bold leading-snug">
              {event.name}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close event details"
            className="shrink-0 rounded-lg p-1.5 text-[#d9ece1] transition hover:bg-[#194c39]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5 p-6">
          <dl className="grid grid-cols-1 gap-3.5 rounded-xl border border-[#e1ece5] bg-[#f8fbf9] p-4 text-sm text-[#193b2d] sm:grid-cols-2">
            <div className="flex items-start gap-2.5">
              <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-[#4c7561]" aria-hidden="true" />
              <div className="min-w-0">
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-[#587466]">
                  Date &amp; Time (IST)
                </dt>
                <dd className="font-medium">{formatDateTime(event.eventDate)}</dd>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#4c7561]" aria-hidden="true" />
              <div className="min-w-0">
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-[#587466]">
                  Venue
                </dt>
                <dd className="break-words font-medium">{event.venue}</dd>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <Users className="mt-0.5 h-4 w-4 shrink-0 text-[#4c7561]" aria-hidden="true" />
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-[#587466]">
                  Available Seats
                </dt>
                <dd className="font-mono font-semibold tabular-nums">
                  {confirmedBooking
                    ? confirmedBooking.event.availableSeats
                    : event.availableSeats}
                </dd>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <Ticket className="mt-0.5 h-4 w-4 shrink-0 text-[#4c7561]" aria-hidden="true" />
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-[#587466]">
                  Price per Ticket
                </dt>
                <dd className="font-mono font-bold text-[#0f3829] tabular-nums">
                  {formatCurrency(event.ticketPrice, event.currency)}
                </dd>
              </div>
            </div>
          </dl>

          {confirmedBooking ? (
            <div
              role="status"
              aria-live="polite"
              className="space-y-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-950"
            >
              <div className="flex items-start gap-3">
                <CheckCircle2
                  className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700"
                  aria-hidden="true"
                />
                <div>
                  <h3 className="font-bold">Booking confirmed!</h3>
                  <p className="mt-1 text-sm text-emerald-900">
                    Reserved{' '}
                    <span className="font-semibold">
                      {confirmedBooking.tickets}{' '}
                      {confirmedBooking.tickets === 1 ? 'ticket' : 'tickets'}
                    </span>{' '}
                    at {formatCurrency(confirmedBooking.unitPrice, confirmedBooking.currency)} each for{' '}
                    <span className="font-mono font-bold">
                      {formatCurrency(confirmedBooking.totalPrice, confirmedBooking.currency)}
                    </span>
                    .
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onGoToBookings();
                  }}
                  className="rounded-xl bg-[#0f3829] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#194c39]"
                >
                  View in My Bookings
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-emerald-300 bg-white px-4 py-2 text-sm font-semibold text-emerald-950 transition hover:bg-emerald-100"
                >
                  Done
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}

              {started ? (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">
                  This event has already started. Ticket booking is closed.
                </div>
              ) : soldOut ? (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
                  All seats are currently booked for this event.
                </div>
              ) : (
                <>
                  <div>
                    <label
                      htmlFor="booking-ticket-count"
                      className="mb-2 block text-xs font-semibold uppercase tracking-wider text-[#335747]"
                    >
                      Select ticket quantity
                    </label>
                    <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#cadad0] bg-[#f9fcfa] p-3.5">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setTickets((prev) => Math.max(1, prev - 1))}
                          disabled={tickets <= 1}
                          aria-label="Decrease ticket count"
                          className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#cadad0] bg-white text-[#0f3829] transition hover:bg-[#eef5f0] disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Minus className="h-4 w-4" />
                        </button>
                        <input
                          id="booking-ticket-count"
                          type="number"
                          min={1}
                          max={maxSelectable}
                          step={1}
                          value={tickets}
                          onChange={(e) => {
                            const val = parseInt(e.target.value, 10);
                            setTickets(Number.isNaN(val) ? 1 : val);
                          }}
                          className="w-16 rounded-lg border border-[#cadad0] bg-white py-1.5 text-center font-mono text-sm font-bold text-[#0f3829]"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setTickets((prev) => Math.min(maxSelectable, prev + 1))
                          }
                          disabled={tickets >= event.availableSeats}
                          aria-label="Increase ticket count"
                          className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#cadad0] bg-white text-[#0f3829] transition hover:bg-[#eef5f0] disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="text-right">
                        <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#587466]">
                          Total due
                        </span>
                        <span className="font-mono text-xl font-extrabold text-[#0f3829] tabular-nums">
                          {formatCurrency(totalEstimate, event.currency)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {!isAuthenticated ? (
                    <div className="rounded-xl border border-[#d6e4db] bg-[#f3f8f5] p-4 text-sm text-[#1e4232]">
                      <p className="mb-3 font-medium">
                        Sign in or create an account to reserve your tickets.
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenAuth('login')}
                          className="rounded-xl bg-[#0f3829] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#194c39]"
                        >
                          Sign in to book
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenAuth('register')}
                          className="rounded-xl bg-[#a3e635] px-4 py-2 text-sm font-bold text-[#092218] transition hover:bg-[#bef264]"
                        >
                          Create account
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="submit"
                      disabled={submitting}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#a3e635] px-5 py-3 text-sm font-bold text-[#092218] shadow-xs transition hover:bg-[#bef264] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {submitting && (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      )}
                      Confirm booking ({formatCurrency(totalEstimate, event.currency)})
                    </button>
                  )}
                </>
              )}
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

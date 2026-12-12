import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  Loader2,
  MapPin,
  RefreshCw,
  Ticket,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { api, ApiError } from '../lib/api';
import { formatCurrency, formatDateTime, hasEventStarted } from '../lib/format';
import { BookingItem } from '../types/api';

interface MyBookingsViewProps {
  onBrowseEvents: () => void;
  onBookingCancelled: () => void;
}

function BookingsSkeleton() {
  return (
    <div aria-label="Loading bookings" className="space-y-4">
      {[1, 2].map((item) => (
        <div
          key={item}
          className="animate-pulse rounded-2xl border border-[#d6e4db] bg-white p-6 shadow-xs"
        >
          <div className="mb-3 flex gap-2">
            <div className="h-5 w-20 rounded bg-[#e8f0eb]" />
            <div className="h-5 w-24 rounded-full bg-[#e8f0eb]" />
          </div>
          <div className="mb-3 h-6 w-1/2 rounded bg-[#dfebe4]" />
          <div className="h-4 w-2/3 rounded bg-[#e8f0eb]" />
        </div>
      ))}
    </div>
  );
}

/**
 * Authenticated user's booking history showing booking-time price/currency snapshots,
 * IST event timestamps, and two-step cancellation before event start.
 */
export function MyBookingsView({
  onBrowseEvents,
  onBookingCancelled,
}: MyBookingsViewProps) {
  const { token } = useAuth();
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const loadBookings = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const list = await api.getMyBookings(token);
      setBookings(list);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Unable to load your bookings right now.');
      }
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const handleCancel = async (bookingId: string) => {
    if (!token) return;
    setCancellingId(bookingId);
    setFeedback(null);
    try {
      const updated = await api.cancelBooking(token, bookingId);
      setBookings((prev) =>
        prev.map((item) => (item.id === bookingId ? updated : item))
      );
      setConfirmingId(null);
      setFeedback({
        type: 'success',
        text: `Cancelled booking for "${updated.event.name}" and restored ${updated.tickets} ${
          updated.tickets === 1 ? 'seat' : 'seats'
        }.`,
      });
      onBookingCancelled();
    } catch (err) {
      setConfirmingId(null);
      setFeedback({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'Failed to cancel booking.',
      });
    } finally {
      setCancellingId(null);
    }
  };

  const confirmedCount = bookings.filter((b) => b.status === 'confirmed').length;
  const cancelledCount = bookings.filter((b) => b.status === 'cancelled').length;
  const activeTickets = bookings
    .filter((b) => b.status === 'confirmed')
    .reduce((acc, b) => acc + b.tickets, 0);

  return (
    <section aria-labelledby="my-bookings-heading" className="space-y-6">
      <div className="rounded-2xl border border-[#d6e4db] bg-white px-6 py-6 shadow-xs sm:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <span className="inline-block rounded-full border border-[#d3e4da] bg-[#eef5f0] px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#1f4a38]">
              Reservations
            </span>
            <h1
              id="my-bookings-heading"
              className="mt-2 text-2xl font-extrabold tracking-tight text-[#0f3829] sm:text-3xl"
            >
              My Bookings
            </h1>
            <p className="mt-1 text-sm text-[#4e6b5d]">
              Review ticket quantities, locked booking prices, IST timestamps, and eligible cancellations.
            </p>
          </div>

          <button
            type="button"
            onClick={loadBookings}
            disabled={loading}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-[#cadad0] bg-[#f8fbf9] px-4 py-2.5 text-sm font-semibold text-[#0f3829] transition hover:bg-[#eef5f0] disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            Refresh
          </button>
        </div>

        {!loading && !error && bookings.length > 0 && (
          <div className="mt-5 grid grid-cols-1 gap-3 border-t border-[#e8f1eb] pt-4 sm:max-w-lg sm:grid-cols-3">
            <div>
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#587466]">
                Confirmed
              </span>
              <span className="font-mono text-xl font-extrabold text-[#0f3829] tabular-nums">
                {confirmedCount}
              </span>
            </div>
            <div>
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#587466]">
                Active tickets
              </span>
              <span className="font-mono text-xl font-extrabold text-[#0f3829] tabular-nums">
                {activeTickets}
              </span>
            </div>
            <div>
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#587466]">
                Cancelled
              </span>
              <span className="font-mono text-xl font-extrabold text-slate-600 tabular-nums">
                {cancelledCount}
              </span>
            </div>
          </div>
        )}
      </div>

      {feedback && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          aria-live="polite"
          className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
              : 'border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" aria-hidden="true" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {loading ? (
        <BookingsSkeleton />
      ) : error ? (
        <div
          role="alert"
          className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center text-rose-900"
        >
          <p className="font-semibold">{error}</p>
          <button
            type="button"
            onClick={loadBookings}
            className="mt-3 rounded-xl bg-rose-700 px-4 py-2 text-sm font-bold text-white transition hover:bg-rose-800"
          >
            Try again
          </button>
        </div>
      ) : bookings.length === 0 ? (
        <div className="rounded-2xl border border-[#d6e4db] bg-white p-10 text-center shadow-xs">
          <Ticket className="mx-auto h-10 w-10 text-[#668576]" aria-hidden="true" />
          <h2 className="mt-3 text-lg font-bold text-[#0f3829]">No bookings yet</h2>
          <p className="mt-1 text-sm text-[#4e6b5d]">
            Browse upcoming events and reserve your seats in seconds.
          </p>
          <button
            type="button"
            onClick={onBrowseEvents}
            className="mt-5 rounded-xl bg-[#a3e635] px-5 py-2.5 text-sm font-bold text-[#092218] shadow-xs transition hover:bg-[#bef264]"
          >
            Explore upcoming events
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {bookings.map((booking) => {
            const started = hasEventStarted(booking.event.eventDate);
            const isConfirmed = booking.status === 'confirmed';
            const canCancel = isConfirmed && !started;
            const isConfirming = confirmingId === booking.id;
            const isCancelling = cancellingId === booking.id;

            const leftAccentClass = !isConfirmed
              ? 'border-l-4 border-l-slate-300 bg-[#fafcfb]'
              : started
                ? 'border-l-4 border-l-amber-400 bg-white'
                : 'border-l-4 border-l-[#65a30d] bg-white';

            return (
              <article
                key={booking.id}
                className={`rounded-2xl border border-[#d6e4db] p-5 shadow-xs transition sm:p-6 ${leftAccentClass}`}
              >
                <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-start">
                  <div className="min-w-0 flex-1 space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide ${
                          isConfirmed
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                            : 'border-slate-300 bg-slate-100 text-slate-700'
                        }`}
                      >
                        {isConfirmed ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                        ) : (
                          <XCircle className="h-3.5 w-3.5 text-slate-600" aria-hidden="true" />
                        )}
                        {booking.status}
                      </span>

                      <span className="rounded-md border border-[#e1ece5] bg-[#f6faf7] px-2 py-0.5 font-mono text-[11px] font-medium text-[#4a6859]">
                        {booking.event.eventCode}
                      </span>

                      <span className="rounded-full border border-[#d3e4da] bg-[#eef5f0] px-2.5 py-0.5 text-xs font-semibold text-[#1f4a38]">
                        {booking.event.category}
                      </span>
                    </div>

                    <h2
                      className={`break-words text-lg font-bold tracking-tight ${
                        isConfirmed ? 'text-[#0c231a]' : 'text-slate-700'
                      }`}
                    >
                      {booking.event.name}
                    </h2>

                    <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-[#355647]">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="h-4 w-4 shrink-0 text-[#4c7561]" aria-hidden="true" />
                        {formatDateTime(booking.event.eventDate)}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="h-4 w-4 shrink-0 text-[#4c7561]" aria-hidden="true" />
                        <span className="break-words">{booking.event.venue}</span>
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#587466]">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        Booked on {formatDateTime(booking.bookedAt)}
                      </span>
                      {booking.cancelledAt && (
                        <span>Cancelled on {formatDateTime(booking.cancelledAt)}</span>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-col items-start gap-3 border-t border-[#e6efe9] pt-4 lg:min-w-[230px] lg:items-end lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
                    <div className="grid w-full grid-cols-1 gap-3 rounded-xl border border-[#e6efe9] bg-[#f8fbf9] p-3 min-[320px]:grid-cols-2 lg:text-right">
                      <div>
                        <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#587466]">
                          Tickets
                        </span>
                        <span className="font-mono text-sm font-bold text-[#0f3829] tabular-nums">
                          {booking.tickets} × {formatCurrency(booking.unitPrice, booking.currency)}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#587466]">
                          Saved total
                        </span>
                        <span
                          className={`font-mono text-lg font-extrabold tabular-nums ${
                            isConfirmed ? 'text-[#0f3829]' : 'text-slate-600 line-through'
                          }`}
                        >
                          {formatCurrency(booking.totalPrice, booking.currency)}
                        </span>
                      </div>
                    </div>

                    {canCancel ? (
                      isConfirming ? (
                        <div className="w-full rounded-xl border border-rose-200 bg-rose-50 p-3 text-left lg:text-right">
                          <p className="mb-2 text-xs font-semibold text-rose-900">
                            Cancel {booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'}{' '}
                            and restore seats?
                          </p>
                          <div className="flex flex-wrap gap-2 lg:justify-end">
                            <button
                              type="button"
                              disabled={isCancelling}
                              onClick={() => handleCancel(booking.id)}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-rose-700 disabled:opacity-60"
                            >
                              {isCancelling && (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                              )}
                              Confirm cancellation
                            </button>
                            <button
                              type="button"
                              disabled={isCancelling}
                              onClick={() => setConfirmingId(null)}
                              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                            >
                              Keep booking
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmingId(booking.id)}
                          className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-2 text-xs font-bold text-rose-800 transition hover:bg-rose-100"
                        >
                          Cancel booking
                        </button>
                      )
                    ) : isConfirmed && started ? (
                      <span className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-900">
                        Event started — cancellation unavailable
                      </span>
                    ) : null}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

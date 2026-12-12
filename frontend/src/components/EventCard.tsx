import { ArrowRight, Calendar, MapPin, Users } from 'lucide-react';
import { formatCurrency, formatDateTime, hasEventStarted } from '../lib/format';
import { EventItem } from '../types/api';

interface EventCardProps {
  event: EventItem;
  onSelect: (event: EventItem) => void;
}

/**
 * Event summary card displaying code, category, IST schedule, seat status,
 * formatted ticket price, and disabled booking state for started or sold-out events.
 */
export function EventCard({ event, onSelect }: EventCardProps) {
  const started = hasEventStarted(event.eventDate);
  const soldOut = event.availableSeats === 0;
  const unavailable = started || soldOut;
  const lowSeats = !unavailable && event.availableSeats <= 10;

  return (
    <article className="group flex h-full min-w-0 flex-col justify-between rounded-2xl border border-[#d6e4db] bg-white p-5 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[#9ec4ae] hover:shadow-md">
      <div className="min-w-0">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span className="rounded-md border border-[#e1ece5] bg-[#f6faf7] px-2 py-0.5 font-mono text-[11px] font-medium text-[#4a6859]">
            {event.eventCode}
          </span>
          <span className="rounded-full border border-[#d3e4da] bg-[#eef5f0] px-2.5 py-0.5 text-xs font-semibold text-[#1f4a38]">
            {event.category}
          </span>
        </div>

        <h2 className="mb-4 break-words text-[18px] font-bold leading-snug tracking-tight text-[#0c231a] transition-colors group-hover:text-[#0f3829]">
          {event.name}
        </h2>

        <dl className="space-y-2.5 rounded-xl border border-[#ebf2ed] bg-[#f9fcfa] p-3.5 text-sm text-[#2e4f40]">
          <div className="flex items-start gap-2.5">
            <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-[#4c7561]" aria-hidden="true" />
            <div className="min-w-0">
              <dt className="sr-only">Date and time</dt>
              <dd className="font-medium text-[#163628]">{formatDateTime(event.eventDate)}</dd>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#4c7561]" aria-hidden="true" />
            <div className="min-w-0">
              <dt className="sr-only">Venue</dt>
              <dd className="break-words">{event.venue}</dd>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Users className="h-4 w-4 shrink-0 text-[#4c7561]" aria-hidden="true" />
            <dt className="sr-only">Available seats</dt>
            <dd className="tabular-nums">
              {started ? (
                <span className="font-semibold text-amber-800">Event already started</span>
              ) : soldOut ? (
                <span className="font-semibold text-rose-700">0 seats available (Sold out)</span>
              ) : lowSeats ? (
                <span className="font-semibold text-amber-800">
                  Only {event.availableSeats} {event.availableSeats === 1 ? 'seat' : 'seats'} left
                </span>
              ) : (
                <span className="font-medium text-[#1b4a36]">
                  {event.availableSeats} seats available
                </span>
              )}
            </dd>
          </div>
        </dl>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#e8f1eb] pt-4">
        <div className="min-w-0">
          <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#587466]">
            Per ticket
          </span>
          <span className="font-mono text-xl font-extrabold tracking-tight text-[#0f3829] tabular-nums">
            {formatCurrency(event.ticketPrice, event.currency)}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {unavailable ? (
            <>
              <button
                type="button"
                onClick={() => onSelect(event)}
                className="rounded-xl px-2.5 py-2 text-xs font-semibold text-[#2d5644] transition hover:bg-[#eef5f0] hover:text-[#0f3829]"
              >
                Details
              </button>
              <button
                type="button"
                disabled
                aria-disabled="true"
                title={started ? 'Booking closed because event has started' : 'All seats are sold out'}
                className="inline-flex cursor-not-allowed items-center rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-sm font-bold text-slate-500"
              >
                {started ? 'Started' : 'Sold out'}
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => onSelect(event)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#a3e635] px-4 py-2.5 text-sm font-bold text-[#092218] shadow-xs transition hover:bg-[#bef264]"
            >
              Book tickets
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

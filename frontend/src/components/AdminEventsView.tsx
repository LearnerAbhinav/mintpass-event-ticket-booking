import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Edit3,
  Loader2,
  MapPin,
  PlusCircle,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { api, ApiError } from '../lib/api';
import {
  formatCurrency,
  formatDateTime,
  hasEventStarted,
  parseDisplayDateTimeToIso,
  SUPPORTED_CURRENCIES,
  toDisplayDateTimeInput,
} from '../lib/format';
import { EventItem, SupportedCurrency } from '../types/api';

interface AdminEventsViewProps {
  onEventsChanged: () => void;
}

/**
 * Admin-only event management studio supporting event creation, metadata editing
 * (with `availableSeats` locked), atomic seat additions, and protected deletion.
 */
export function AdminEventsView({ onEventsChanged }: AdminEventsViewProps) {
  const { token } = useAuth();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [includePast, setIncludePast] = useState(true);

  // Create form state & inline feedback
  const [eventCode, setEventCode] = useState('');
  const [name, setName] = useState('');
  const [venue, setVenue] = useState('');
  const [category, setCategory] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [ticketPrice, setTicketPrice] = useState('1499.00');
  const [currency, setCurrency] = useState<SupportedCurrency>('INR');
  const [availableSeats, setAvailableSeats] = useState('50');
  const [creating, setCreating] = useState(false);
  const [createFeedback, setCreateFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Edit modal state & inline error
  const [editing, setEditing] = useState<EventItem | null>(null);
  const [editCode, setEditCode] = useState('');
  const [editName, setEditName] = useState('');
  const [editVenue, setEditVenue] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editCurrency, setEditCurrency] = useState<SupportedCurrency>('INR');
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  // Per-event inline actions & errors
  const [seatInputs, setSeatInputs] = useState<Record<string, string>>({});
  const [addingSeatsId, setAddingSeatsId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [rowFeedback, setRowFeedback] = useState<
    Record<string, { type: 'success' | 'error'; text: string }>
  >({});

  const loadEvents = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setLoadError(null);
    try {
      const list = await api.searchEvents({ includePast }, token);
      setEvents(list);
    } catch (err) {
      setLoadError(err instanceof ApiError ? err.message : 'Failed to load events.');
    } finally {
      setLoading(false);
    }
  }, [includePast, token]);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  useEffect(() => {
    if (!editing) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setEditing(null);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [editing]);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setCreateFeedback(null);

    const parsedPrice = Number(ticketPrice);
    const parsedSeats = Number(availableSeats);

    if (!eventCode.trim() || !name.trim() || !venue.trim() || !category.trim() || !eventDate) {
      setCreateFeedback({
        type: 'error',
        text: 'Please fill in all required fields before creating the event.',
      });
      return;
    }
    const isoEventDate = parseDisplayDateTimeToIso(eventDate);
    if (!isoEventDate || Number.isNaN(Date.parse(isoEventDate)) || Date.parse(isoEventDate) <= Date.now()) {
      setCreateFeedback({
        type: 'error',
        text: 'Event date and time must be in the future (IST).',
      });
      return;
    }

    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      setCreateFeedback({ type: 'error', text: 'Ticket price must be 0 or greater.' });
      return;
    }
    if (!Number.isInteger(parsedSeats) || parsedSeats < 0) {
      setCreateFeedback({
        type: 'error',
        text: 'Available seats must be a whole number (0 or greater).',
      });
      return;
    }

    setCreating(true);
    try {
      const created = await api.createEvent(token, {
        eventCode: eventCode.trim(),
        name: name.trim(),
        venue: venue.trim(),
        category: category.trim(),
        eventDate: isoEventDate,
        ticketPrice: parsedPrice,
        currency,
        availableSeats: parsedSeats,
      });
      setEventCode('');
      setName('');
      setVenue('');
      setCategory('');
      setEventDate('');
      setTicketPrice('1499.00');
      setCurrency('INR');
      setAvailableSeats('50');
      setCreateFeedback({
        type: 'success',
        text: `Published "${created.name}" (${created.eventCode}).`,
      });
      await loadEvents();
      onEventsChanged();
    } catch (err) {
      setCreateFeedback({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'Could not create event.',
      });
    } finally {
      setCreating(false);
    }
  };

  const openEdit = (ev: EventItem) => {
    setEditing(ev);
    setEditCode(ev.eventCode);
    setEditName(ev.name);
    setEditVenue(ev.venue);
    setEditCategory(ev.category);
    setEditDate(toDisplayDateTimeInput(ev.eventDate));
    setEditPrice(String(ev.ticketPrice));
    setEditCurrency(ev.currency);
    setEditError(null);
  };

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!token || !editing) return;
    setEditError(null);

    if (
      !editCode.trim() ||
      !editName.trim() ||
      !editVenue.trim() ||
      !editCategory.trim() ||
      !editDate
    ) {
      setEditError('Please fill in all required event fields.');
      return;
    }

    const parsedPrice = Number(editPrice);
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      setEditError('Ticket price must be 0 or greater.');
      return;
    }

    const originalEditDate = toDisplayDateTimeInput(editing.eventDate);
    const dateChanged = editDate !== originalEditDate;
    let nextEventDateIso: string | undefined;

    if (dateChanged) {
      const parsedIso = parseDisplayDateTimeToIso(editDate);
      if (!parsedIso || Number.isNaN(Date.parse(parsedIso)) || Date.parse(parsedIso) <= Date.now()) {
        setEditError('Updated event date and time must be in the future (IST).');
        return;
      }
      nextEventDateIso = parsedIso;
    }

    setSavingEdit(true);
    try {
      const updated = await api.updateEvent(token, editing.id, {
        eventCode: editCode.trim(),
        name: editName.trim(),
        venue: editVenue.trim(),
        category: editCategory.trim(),
        ...(nextEventDateIso ? { eventDate: nextEventDateIso } : {}),
        ticketPrice: parsedPrice,
        currency: editCurrency,
      });
      const editedId = editing.id;
      setEditing(null);
      setRowFeedback((prev) => ({
        ...prev,
        [editedId]: {
          type: 'success',
          text: `Saved metadata updates for "${updated.name}".`,
        },
      }));
      await loadEvents();
      onEventsChanged();
    } catch (err) {
      setEditError(err instanceof ApiError ? err.message : 'Could not update event.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleAddSeats = async (ev: EventItem) => {
    if (!token) return;
    setRowFeedback((prev) => {
      const next = { ...prev };
      delete next[ev.id];
      return next;
    });

    const raw = seatInputs[ev.id] ?? '';
    const seats = Number(raw);
    if (!Number.isInteger(seats) || seats < 1) {
      setRowFeedback((prev) => ({
        ...prev,
        [ev.id]: {
          type: 'error',
          text: 'Enter a whole number of at least 1 seat to add.',
        },
      }));
      return;
    }

    setAddingSeatsId(ev.id);
    try {
      const updated = await api.addEventSeats(token, ev.id, seats);
      setSeatInputs((prev) => ({ ...prev, [ev.id]: '' }));
      setRowFeedback((prev) => ({
        ...prev,
        [ev.id]: {
          type: 'success',
          text: `Added ${seats} ${seats === 1 ? 'seat' : 'seats'}. Available seats: ${
            updated.availableSeats
          }.`,
        },
      }));
      await loadEvents();
      onEventsChanged();
    } catch (err) {
      setRowFeedback((prev) => ({
        ...prev,
        [ev.id]: {
          type: 'error',
          text: err instanceof ApiError ? err.message : 'Failed to add seats.',
        },
      }));
    } finally {
      setAddingSeatsId(null);
    }
  };

  const handleDelete = async (ev: EventItem) => {
    if (!token) return;
    setDeletingId(ev.id);
    setRowFeedback((prev) => {
      const next = { ...prev };
      delete next[ev.id];
      return next;
    });

    try {
      await api.deleteEvent(token, ev.id);
      setConfirmDeleteId(null);
      await loadEvents();
      onEventsChanged();
    } catch (err) {
      setConfirmDeleteId(null);
      setRowFeedback((prev) => ({
        ...prev,
        [ev.id]: {
          type: 'error',
          text: err instanceof ApiError ? err.message : 'Failed to delete event.',
        },
      }));
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <section aria-labelledby="admin-studio-heading" className="space-y-6">
      <div className="rounded-2xl border border-[#d6e4db] bg-white px-6 py-6 shadow-xs sm:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#d3e4da] bg-[#eef5f0] px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#1f4a38]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#0f3829]" aria-hidden="true" />
              Admin Studio
            </span>
            <h1
              id="admin-studio-heading"
              className="mt-2 text-2xl font-extrabold tracking-tight text-[#0f3829] sm:text-3xl"
            >
              Event Inventory Management
            </h1>
            <p className="mt-1 text-sm text-[#4e6b5d]">
              Publish events with unique codes, edit details, allocate additional seats, or delete unused events.
            </p>
          </div>
          <div className="rounded-xl border border-[#e1ece5] bg-[#f8fbf9] px-4 py-2.5 text-left sm:text-right">
            <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#587466]">
              Visible events
            </span>
            <span className="font-mono text-xl font-extrabold text-[#0f3829] tabular-nums">
              {events.length}
            </span>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-[#d6e4db] bg-white p-5 shadow-xs sm:p-6">
        <div className="mb-5 border-b border-[#e8f1eb] pb-4">
          <h2 className="text-lg font-bold text-[#0f3829]">Create New Event</h2>
          <p className="mt-0.5 text-xs text-[#587466]">
            Event codes must be unique. Initial seat capacity is managed transactionally once published.
          </p>
        </div>

        <form onSubmit={handleCreate} className="space-y-5" noValidate>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-12">
            <div className="lg:col-span-3">
              <label
                htmlFor="create-code"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#335747]"
              >
                Event code *
              </label>
              <input
                id="create-code"
                type="text"
                required
                value={eventCode}
                onChange={(e) => setEventCode(e.target.value)}
                placeholder="CONF-2027"
                className="w-full rounded-xl border border-[#cadad0] bg-[#f9fcfa] px-3 py-2.5 font-mono text-sm text-[#0d241b] transition focus:border-[#0f3829] focus:bg-white"
              />
            </div>

            <div className="lg:col-span-6">
              <label
                htmlFor="create-name"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#335747]"
              >
                Event name *
              </label>
              <input
                id="create-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Craftsmanship Engineering Summit"
                className="w-full rounded-xl border border-[#cadad0] bg-[#f9fcfa] px-3 py-2.5 text-sm text-[#0d241b] transition focus:border-[#0f3829] focus:bg-white"
              />
            </div>

            <div className="lg:col-span-3">
              <label
                htmlFor="create-category"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#335747]"
              >
                Category *
              </label>
              <input
                id="create-category"
                type="text"
                required
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Conference"
                className="w-full rounded-xl border border-[#cadad0] bg-[#f9fcfa] px-3 py-2.5 text-sm text-[#0d241b] transition focus:border-[#0f3829] focus:bg-white"
              />
            </div>

            <div className="lg:col-span-4">
              <label
                htmlFor="create-venue"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#335747]"
              >
                Venue *
              </label>
              <input
                id="create-venue"
                type="text"
                required
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
                placeholder="Greenwood Convention Hall"
                className="w-full rounded-xl border border-[#cadad0] bg-[#f9fcfa] px-3 py-2.5 text-sm text-[#0d241b] transition focus:border-[#0f3829] focus:bg-white"
              />
            </div>

            <div className="lg:col-span-3">
              <label
                htmlFor="create-date"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#335747]"
              >
                Date &amp; time (IST) *
              </label>
              <input
                id="create-date"
                type="datetime-local"
                min={toDisplayDateTimeInput(new Date().toISOString())}
                required
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="w-full rounded-xl border border-[#cadad0] bg-[#f9fcfa] px-3 py-2.5 text-sm text-[#0d241b] transition focus:border-[#0f3829] focus:bg-white"
              />
            </div>

            <div className="lg:col-span-1">
              <label
                htmlFor="create-currency"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#335747]"
              >
                Currency *
              </label>
              <select
                id="create-currency"
                value={currency}
                onChange={(e) => setCurrency(e.target.value as SupportedCurrency)}
                className="w-full rounded-xl border border-[#cadad0] bg-[#f9fcfa] px-2.5 py-2.5 font-mono text-sm text-[#0d241b] transition focus:border-[#0f3829] focus:bg-white"
              >
                {SUPPORTED_CURRENCIES.map((code) => (
                  <option key={code} value={code}>
                    {code}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2">
              <label
                htmlFor="create-price"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#335747]"
              >
                Price *
              </label>
              <input
                id="create-price"
                type="number"
                min="0"
                step="0.01"
                required
                value={ticketPrice}
                onChange={(e) => setTicketPrice(e.target.value)}
                className="w-full rounded-xl border border-[#cadad0] bg-[#f9fcfa] px-3 py-2.5 font-mono text-sm text-[#0d241b] transition focus:border-[#0f3829] focus:bg-white"
              />
            </div>

            <div className="lg:col-span-2">
              <label
                htmlFor="create-seats"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#335747]"
              >
                Seats *
              </label>
              <input
                id="create-seats"
                type="number"
                min="0"
                step="1"
                required
                value={availableSeats}
                onChange={(e) => setAvailableSeats(e.target.value)}
                className="w-full rounded-xl border border-[#cadad0] bg-[#f9fcfa] px-3 py-2.5 font-mono text-sm text-[#0d241b] transition focus:border-[#0f3829] focus:bg-white"
              />
            </div>
          </div>

          {createFeedback && (
            <div
              role={createFeedback.type === 'error' ? 'alert' : 'status'}
              aria-live="polite"
              className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm ${
                createFeedback.type === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
                  : 'border-rose-200 bg-rose-50 text-rose-800'
              }`}
            >
              {createFeedback.type === 'success' ? (
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700"
                  aria-hidden="true"
                />
              ) : (
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0 text-rose-700"
                  aria-hidden="true"
                />
              )}
              <span>{createFeedback.text}</span>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={creating}
              className="inline-flex items-center gap-2 rounded-xl bg-[#a3e635] px-5 py-2.5 text-sm font-bold text-[#092218] shadow-xs transition hover:bg-[#bef264] disabled:opacity-60"
            >
              {creating && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              Create event
            </button>
          </div>
        </form>
      </div>

      <div className="rounded-2xl border border-[#d6e4db] bg-white p-5 shadow-xs sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#e8f1eb] pb-4">
          <h2 className="text-lg font-bold text-[#0f3829]">Managed Events ({events.length})</h2>
          <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-[#2d5644]">
            <input
              type="checkbox"
              checked={includePast}
              onChange={(e) => setIncludePast(e.target.checked)}
              className="h-4 w-4 rounded accent-[#0f3829]"
            />
            Include past events
          </label>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-12 text-sm text-[#355647]">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
            Loading events...
          </div>
        ) : loadError ? (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-center text-sm text-rose-800"
          >
            {loadError}
          </div>
        ) : events.length === 0 ? (
          <p className="py-10 text-center text-sm text-[#4e6b5d]">
            No events found. Use the form above to publish your first event.
          </p>
        ) : (
          <div className="space-y-3.5">
            {events.map((ev) => {
              const started = hasEventStarted(ev.eventDate);
              const feedbackForRow = rowFeedback[ev.id];
              const confirmingDelete = confirmDeleteId === ev.id;

              return (
                <div
                  key={ev.id}
                  className="rounded-2xl border border-[#dce8e0] bg-[#f9fcfa] p-4 transition hover:border-[#b7d0c1]"
                >
                  <div className="flex flex-col justify-between gap-4 xl:flex-row xl:items-center">
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md border border-[#d6e4db] bg-white px-2 py-0.5 font-mono text-xs font-semibold text-[#0f3829]">
                          {ev.eventCode}
                        </span>
                        <span className="rounded-full border border-[#d3e4da] bg-[#eef5f0] px-2.5 py-0.5 text-xs font-semibold text-[#1f4a38]">
                          {ev.category}
                        </span>
                        {started && (
                          <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                            Past event
                          </span>
                        )}
                      </div>

                      <h3 className="break-words text-base font-bold text-[#0c231a]">{ev.name}</h3>

                      <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-[#446354]">
                        <span className="inline-flex items-center gap-1.5">
                          <Calendar className="h-3.5 w-3.5 text-[#4c7561]" aria-hidden="true" />
                          {formatDateTime(ev.eventDate)}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5 text-[#4c7561]" aria-hidden="true" />
                          <span className="break-words">{ev.venue}</span>
                        </span>
                        <span className="font-mono font-semibold text-[#0f3829] tabular-nums">
                          {formatCurrency(ev.ticketPrice, ev.currency)} • {ev.availableSeats} seats left
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <div className="flex max-w-full flex-wrap items-center gap-1.5 rounded-xl border border-[#cadad0] bg-white p-1">
                        <label htmlFor={`add-seats-${ev.id}`} className="sr-only">
                          Seats to add to {ev.name}
                        </label>
                        <input
                          id={`add-seats-${ev.id}`}
                          type="number"
                          min="1"
                          step="1"
                          placeholder="+ seats"
                          value={seatInputs[ev.id] ?? ''}
                          onChange={(e) =>
                            setSeatInputs((prev) => ({ ...prev, [ev.id]: e.target.value }))
                          }
                          className="w-20 rounded-lg px-2 py-1 font-mono text-xs text-[#0d241b]"
                        />
                        <button
                          type="button"
                          disabled={addingSeatsId === ev.id}
                          onClick={() => handleAddSeats(ev)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#0f3829] px-3 py-1.5 text-xs font-bold text-white transition hover:bg-[#194c39] disabled:opacity-60"
                        >
                          {addingSeatsId === ev.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                          ) : (
                            <PlusCircle className="h-3.5 w-3.5 text-[#a3e635]" aria-hidden="true" />
                          )}
                          Add seats
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => openEdit(ev)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#cadad0] bg-white px-3.5 py-2 text-xs font-bold text-[#0f3829] transition hover:bg-[#eef5f0]"
                      >
                        <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                        Edit
                      </button>

                      {confirmingDelete ? (
                        <div className="flex max-w-full flex-wrap items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 p-1">
                          <button
                            type="button"
                            disabled={deletingId === ev.id}
                            onClick={() => handleDelete(ev)}
                            className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-rose-700 disabled:opacity-60"
                          >
                            {deletingId === ev.id && (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                            )}
                            Confirm delete
                          </button>
                          <button
                            type="button"
                            disabled={deletingId === ev.id}
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-white"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(ev.id)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-800 transition hover:bg-rose-100"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Delete
                        </button>
                      )}
                    </div>
                  </div>

                  {feedbackForRow && (
                    <div
                      role={feedbackForRow.type === 'error' ? 'alert' : 'status'}
                      aria-live="polite"
                      className={`mt-3 flex items-start gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium ${
                        feedbackForRow.type === 'success'
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                          : 'border-rose-200 bg-rose-50 text-rose-800'
                      }`}
                    >
                      {feedbackForRow.type === 'success' ? (
                        <CheckCircle2
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700"
                          aria-hidden="true"
                        />
                      ) : (
                        <AlertCircle
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-700"
                          aria-hidden="true"
                        />
                      )}
                      <span>{feedbackForRow.text}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {editing && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[#081d15]/60 p-4 backdrop-blur-xs sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-event-title"
        >
          <div className="my-auto w-full max-w-lg rounded-2xl border border-[#d4e2d9] bg-white shadow-2xl">
            <div className="flex items-center justify-between rounded-t-2xl bg-[#0f3829] px-6 py-4 text-white">
              <div>
                <h3 id="edit-event-title" className="text-lg font-bold">
                  Edit Event Details
                </h3>
                <p className="text-xs text-[#b7d6c5]">
                  Update metadata for {editing.eventCode}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditing(null)}
                aria-label="Close edit modal"
                className="rounded-lg p-1.5 text-[#d9ece1] transition hover:bg-[#194c39]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-4 p-6">
              {editError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{editError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="edit-code"
                    className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#335747]"
                  >
                    Event code
                  </label>
                  <input
                    id="edit-code"
                    type="text"
                    required
                    value={editCode}
                    onChange={(e) => setEditCode(e.target.value)}
                    className="w-full rounded-xl border border-[#cadad0] bg-[#f9fcfa] px-3 py-2 font-mono text-sm"
                  />
                </div>
                <div>
                  <label
                    htmlFor="edit-category"
                    className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#335747]"
                  >
                    Category
                  </label>
                  <input
                    id="edit-category"
                    type="text"
                    required
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value)}
                    className="w-full rounded-xl border border-[#cadad0] bg-[#f9fcfa] px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="edit-name"
                  className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#335747]"
                >
                  Event name
                </label>
                <input
                  id="edit-name"
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full rounded-xl border border-[#cadad0] bg-[#f9fcfa] px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="edit-venue"
                  className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#335747]"
                >
                  Venue
                </label>
                <input
                  id="edit-venue"
                  type="text"
                  required
                  value={editVenue}
                  onChange={(e) => setEditVenue(e.target.value)}
                  className="w-full rounded-xl border border-[#cadad0] bg-[#f9fcfa] px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="sm:col-span-3">
                  <label
                    htmlFor="edit-date"
                    className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#335747]"
                  >
                    Date &amp; time (IST)
                  </label>
                  <input
                    id="edit-date"
                    type="datetime-local"
                    required
                    value={editDate}
                    onChange={(e) => setEditDate(e.target.value)}
                    className="w-full rounded-xl border border-[#cadad0] bg-[#f9fcfa] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label
                    htmlFor="edit-currency"
                    className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#335747]"
                  >
                    Currency
                  </label>
                  <select
                    id="edit-currency"
                    value={editCurrency}
                    onChange={(e) => setEditCurrency(e.target.value as SupportedCurrency)}
                    className="w-full rounded-xl border border-[#cadad0] bg-[#f9fcfa] px-3 py-2 font-mono text-sm"
                  >
                    {SUPPORTED_CURRENCIES.map((code) => (
                      <option key={code} value={code}>
                        {code}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label
                    htmlFor="edit-price"
                    className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#335747]"
                  >
                    Ticket price
                  </label>
                  <input
                    id="edit-price"
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={editPrice}
                    onChange={(e) => setEditPrice(e.target.value)}
                    className="w-full rounded-xl border border-[#cadad0] bg-[#f9fcfa] px-3 py-2 font-mono text-sm"
                  />
                </div>
              </div>

              <div className="rounded-xl border border-[#dce8e0] bg-[#f3f8f5] px-3.5 py-2.5 text-xs text-[#2d5644]">
                Current available seats:{' '}
                <span className="font-mono font-bold tabular-nums">{editing.availableSeats}</span>.
                Seat counts cannot be altered directly during edits—use{' '}
                <strong>Add seats</strong> on the event card.
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="rounded-xl border border-[#cadad0] px-4 py-2 text-sm font-semibold text-[#0f3829] transition hover:bg-[#eef5f0]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#a3e635] px-5 py-2 text-sm font-bold text-[#092218] shadow-xs transition hover:bg-[#bef264] disabled:opacity-60"
                >
                  {savingEdit && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                  Save changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}

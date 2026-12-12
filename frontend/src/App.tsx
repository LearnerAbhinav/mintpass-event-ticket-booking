import { AlertCircle, CalendarX2, Loader2, Lock, ShieldCheck, Sparkles } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { AdminEventsView } from './components/AdminEventsView';
import { AuthModal } from './components/AuthModal';
import { EventCard } from './components/EventCard';
import { EventDetailModal } from './components/EventDetailModal';
import { EventFilters } from './components/EventFilters';
import { MyBookingsView } from './components/MyBookingsView';
import { ActiveTab, Navbar } from './components/Navbar';
import { AuthProvider, useAuth } from './context/AuthContext';
import { api, ApiError } from './lib/api';
import { EventItem, EventSearchFilters } from './types/api';

function EventGridSkeleton() {
  return (
    <div
      aria-label="Loading upcoming events"
      className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3"
    >
      {[1, 2, 3].map((item) => (
        <div
          key={item}
          className="animate-pulse rounded-2xl border border-[#d6e4db] bg-white p-5 shadow-xs"
        >
          <div className="mb-3 flex items-center justify-between">
            <div className="h-5 w-20 rounded bg-[#e8f0eb]" />
            <div className="h-5 w-24 rounded-full bg-[#e8f0eb]" />
          </div>
          <div className="mb-4 h-6 w-3/4 rounded bg-[#dfebe4]" />
          <div className="space-y-2.5 rounded-xl bg-[#f6faf7] p-3.5">
            <div className="h-4 w-2/3 rounded bg-[#e8f0eb]" />
            <div className="h-4 w-1/2 rounded bg-[#e8f0eb]" />
            <div className="h-4 w-2/5 rounded bg-[#e8f0eb]" />
          </div>
          <div className="mt-5 flex items-center justify-between border-t border-[#ebf2ed] pt-4">
            <div className="h-7 w-20 rounded bg-[#dfebe4]" />
            <div className="h-10 w-32 rounded-xl bg-[#e8f0eb]" />
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Root authenticated event-ticketing workspace coordinating navigation tabs
 * (`events`, `bookings`, `admin`), auth gating, event search, and booking dialogs.
 */
function EventTicketingApp() {
  const { token, isAuthenticated, isAdmin, loginDemo, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<ActiveTab>('events');
  const [events, setEvents] = useState<EventItem[]>([]);
  const [filters, setFilters] = useState<EventSearchFilters>({});
  const [hasSearched, setHasSearched] = useState(false);
  const [loadingEvents, setLoadingEvents] = useState(false);
  const [eventsError, setEventsError] = useState<string | null>(null);
  const [demoLoadingRole, setDemoLoadingRole] = useState<'user' | 'admin' | null>(null);
  const [demoError, setDemoError] = useState<string | null>(null);

  const handleQuickDemoLogin = async (role: 'user' | 'admin') => {
    setDemoError(null);
    setDemoLoadingRole(role);
    try {
      await loginDemo(role);
    } catch (err) {
      setDemoError(
        err instanceof ApiError ? err.message : 'Unable to sign in with the demo account.'
      );
    } finally {
      setDemoLoadingRole(null);
    }
  };

  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);
  const [authModal, setAuthModal] = useState<{ open: boolean; mode: 'login' | 'register' }>({
    open: false,
    mode: 'login',
  });

  const loadUpcoming = useCallback(
    async (activeFilters: EventSearchFilters, filtered: boolean) => {
      if (!isAuthenticated || !token) {
        setEvents([]);
        setEventsError(null);
        setLoadingEvents(false);
        return;
      }

      setLoadingEvents(true);
      setEventsError(null);
      try {
        const list = filtered
          ? await api.searchEvents(activeFilters, token)
          : await api.listUpcomingEvents(token);
        setEvents(list);
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          logout();
          return;
        }
        setEventsError(
          err instanceof ApiError ? err.message : 'Unable to load upcoming events.'
        );
      } finally {
        setLoadingEvents(false);
      }
    },
    [isAuthenticated, token, logout]
  );

  useEffect(() => {
    loadUpcoming(filters, hasSearched);
  }, [filters, hasSearched, loadUpcoming]);

  useEffect(() => {
    if (!isAuthenticated && activeTab === 'bookings') {
      setActiveTab('events');
    }
    if (!isAdmin && activeTab === 'admin') {
      setActiveTab('events');
    }
  }, [isAuthenticated, isAdmin, activeTab]);

  const totalSeatsAvailable = events.reduce((acc, ev) => acc + ev.availableSeats, 0);

  return (
    <div className="min-h-screen w-full bg-[#f3f8f5] text-[#0d241b]">
      <Navbar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenAuth={(mode) => setAuthModal({ open: true, mode })}
      />

      <main className="mx-auto w-full max-w-7xl overflow-x-clip px-4 py-7 sm:px-6 lg:px-8">
        {activeTab === 'events' && (
          <div className="space-y-6">
            <section className="overflow-x-clip rounded-2xl border border-[#1a4736] bg-[#0f3829] px-6 py-7 text-white shadow-sm sm:px-8 sm:py-9">
              <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
                <div className="max-w-2xl space-y-2.5">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#28634d] bg-[#164735] px-3 py-1 text-xs font-semibold text-[#b8e986]">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#a3e635]" aria-hidden="true" />
                    Transactional seat inventory
                  </span>
                  <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl lg:text-4xl">
                    Upcoming Events
                  </h1>
                  <p className="text-sm leading-relaxed text-[#cce2d5] sm:text-base">
                    Browse curated conferences, technical workshops, and live performances. Every
                    reservation uses atomic seat locking, and all event schedules display in IST.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:min-w-[260px]">
                  <div className="rounded-xl border border-[#245c46] bg-[#144231] px-4 py-3.5">
                    <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#add0bc]">
                      Upcoming events
                    </span>
                    <span className="mt-1 block font-mono text-2xl font-extrabold text-[#a3e635] tabular-nums">
                      {events.length}
                    </span>
                  </div>
                  <div className="rounded-xl border border-[#245c46] bg-[#144231] px-4 py-3.5">
                    <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#add0bc]">
                      Open seats
                    </span>
                    <span className="mt-1 block font-mono text-2xl font-extrabold text-white tabular-nums">
                      {totalSeatsAvailable}
                    </span>
                  </div>
                </div>
              </div>
            </section>

            {!isAuthenticated ? (
              <div className="rounded-2xl border border-[#d6e4db] bg-white p-8 text-center shadow-xs sm:p-10">
                <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#eef5f0] text-[#0f3829]">
                  <Lock className="h-6 w-6" aria-hidden="true" />
                </span>
                <h2 className="mt-4 text-xl font-bold text-[#0f3829]">
                  Sign in to browse and book upcoming events
                </h2>
                <p className="mx-auto mt-1.5 max-w-md text-sm text-[#4e6b5d]">
                  Event listings, search filters, and ticket booking require a signed-in MintPass
                  account.
                </p>
                <div className="mt-6 flex flex-wrap justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => setAuthModal({ open: true, mode: 'login' })}
                    className="rounded-xl bg-[#0f3829] px-5 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-[#194c39]"
                  >
                    Sign in
                  </button>
                  <button
                    type="button"
                    onClick={() => setAuthModal({ open: true, mode: 'register' })}
                    className="rounded-xl bg-[#a3e635] px-5 py-2.5 text-sm font-bold text-[#092218] shadow-xs transition hover:bg-[#bef264]"
                  >
                    Create account
                  </button>
                </div>

                <div className="mx-auto mt-6 max-w-xl rounded-xl border border-[#dce8e0] bg-[#f6faf7] p-4 text-left">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#0f3829]">
                      <Sparkles className="h-3.5 w-3.5 text-[#3f7a1c]" aria-hidden="true" />
                      Demo Accounts (Instant Testing)
                    </span>
                    <span className="text-xs text-[#4e6b5d]">Test both roles</span>
                  </div>
                  <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {(
                      [
                        {
                          role: 'user',
                          title: 'Demo User',
                          email: 'demo@mintpass.app',
                          description: 'Browse, book & cancel tickets',
                          cta: 'Test as User',
                        },
                        {
                          role: 'admin',
                          title: 'Demo Admin',
                          email: 'demo-admin@mintpass.app',
                          description: 'Create/edit events & add seats',
                          cta: 'Test as Admin',
                        },
                      ] as const
                    ).map((demo) => (
                      <div
                        key={demo.role}
                        className="flex flex-col justify-between rounded-xl border border-[#d6e4db] bg-white p-3.5"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[#0f3829]">{demo.title}</span>
                            <span className="rounded-full border border-[#c7dccf] bg-[#f4f9f6] px-2 py-0.5 text-[11px] font-semibold text-[#23523f]">
                              {demo.role}
                            </span>
                          </div>
                          <p className="mt-1 font-mono text-xs text-[#1c4635]">{demo.email}</p>
                          <p className="mt-0.5 text-xs text-[#4e6b5d]">{demo.description}</p>
                        </div>
                        <button
                          type="button"
                          disabled={demoLoadingRole !== null}
                          onClick={() => handleQuickDemoLogin(demo.role)}
                          className={`mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-60 ${
                            demo.role === 'admin'
                              ? 'border border-[#194c39] bg-[#eef6f1] text-[#0f3829] hover:bg-[#e1efe6]'
                              : 'bg-[#0f3829] text-white hover:bg-[#194c39]'
                          }`}
                        >
                          {demoLoadingRole === demo.role && (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                          )}
                          {demo.cta}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {demoError && (
                  <p role="alert" className="mt-3 text-sm font-medium text-rose-700">
                    {demoError}
                  </p>
                )}
              </div>
            ) : (
              <>
                <EventFilters
                  filters={filters}
                  loading={loadingEvents}
                  onApply={(next) => {
                    setFilters(next);
                    setHasSearched(true);
                  }}
                  onReset={() => {
                    setFilters({});
                    setHasSearched(false);
                  }}
                />

                {loadingEvents ? (
                  <EventGridSkeleton />
                ) : eventsError ? (
                  <div
                    role="alert"
                    className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center text-rose-900"
                  >
                    <AlertCircle className="mx-auto h-7 w-7 text-rose-700" aria-hidden="true" />
                    <p className="mt-2 font-semibold">{eventsError}</p>
                    <button
                      type="button"
                      onClick={() => loadUpcoming(filters, hasSearched)}
                      className="mt-3 rounded-xl bg-rose-700 px-4 py-2 text-sm font-bold text-white transition hover:bg-rose-800"
                    >
                      Retry
                    </button>
                  </div>
                ) : events.length === 0 ? (
                  <div className="rounded-2xl border border-[#d6e4db] bg-white p-10 text-center shadow-xs">
                    <CalendarX2 className="mx-auto h-10 w-10 text-[#668576]" aria-hidden="true" />
                    <h2 className="mt-3 text-lg font-bold text-[#0f3829]">
                      No matching upcoming events
                    </h2>
                    <p className="mt-1 text-sm text-[#4e6b5d]">
                      {hasSearched
                        ? 'Try widening your search keywords, date window, or price range.'
                        : 'There are currently no upcoming events scheduled.'}
                    </p>
                    {hasSearched && (
                      <button
                        type="button"
                        onClick={() => {
                          setFilters({});
                          setHasSearched(false);
                        }}
                        className="mt-4 rounded-xl bg-[#0f3829] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#194c39]"
                      >
                        Clear all filters
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                    {events.map((event) => (
                      <EventCard
                        key={event.id}
                        event={event}
                        onSelect={(ev) => setSelectedEvent(ev)}
                      />
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {activeTab === 'bookings' && isAuthenticated && (
          <MyBookingsView
            onBrowseEvents={() => setActiveTab('events')}
            onBookingCancelled={() => loadUpcoming(filters, hasSearched)}
          />
        )}

        {activeTab === 'admin' && isAdmin && (
          <AdminEventsView onEventsChanged={() => loadUpcoming(filters, hasSearched)} />
        )}
      </main>

      <EventDetailModal
        event={selectedEvent}
        onClose={() => setSelectedEvent(null)}
        onOpenAuth={(mode) => setAuthModal({ open: true, mode })}
        onGoToBookings={() => setActiveTab('bookings')}
        onBooked={(booking) => {
          setEvents((prev) =>
            prev.map((item) =>
              item.id === booking.eventId
                ? { ...item, availableSeats: booking.event.availableSeats }
                : item
            )
          );
          setSelectedEvent((prev) =>
            prev && prev.id === booking.eventId
              ? { ...prev, availableSeats: booking.event.availableSeats }
              : prev
          );
        }}
      />

      <AuthModal
        initialMode={authModal.mode}
        isOpen={authModal.open}
        onClose={() => setAuthModal((prev) => ({ ...prev, open: false }))}
      />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <EventTicketingApp />
    </AuthProvider>
  );
}

import { CalendarDays, LogOut, Menu, ShieldCheck, Ticket, User as UserIcon, X } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../context/AuthContext';

export type ActiveTab = 'events' | 'bookings' | 'admin';

interface NavbarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  onOpenAuth: (mode: 'login' | 'register') => void;
}

/** Sticky top navigation bar showing role-gated tabs, active session badge, and responsive drawer. */
export function Navbar({ activeTab, onSelectTab, onOpenAuth }: NavbarProps) {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navigate = (tab: ActiveTab) => {
    onSelectTab(tab);
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-30 border-b border-[#1c4b39] bg-[#0f3829] text-[#f3f8f5] shadow-xs">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-3 min-[360px]:gap-4 min-[360px]:px-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={() => navigate('events')}
          className="flex min-w-0 items-center gap-2 rounded-xl text-left transition hover:opacity-90 min-[360px]:gap-2.5"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#a3e635] text-[#092218] shadow-xs">
            <Ticket className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-base font-extrabold tracking-tight text-white">
              MintPass
            </span>
            <span className="block truncate text-[10px] font-semibold uppercase tracking-[0.14em] text-[#a9ccb9]">
              Event Ticketing
            </span>
          </span>
        </button>

        <nav aria-label="Primary navigation" className="hidden items-center gap-1 md:flex">
          <button
            type="button"
            onClick={() => navigate('events')}
            aria-current={activeTab === 'events' ? 'page' : undefined}
            className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold transition ${
              activeTab === 'events'
                ? 'bg-[#a3e635] text-[#092218] shadow-xs'
                : 'text-[#d9ece1] hover:bg-[#194c39] hover:text-white'
            }`}
          >
            <CalendarDays className="h-4 w-4" aria-hidden="true" />
            Upcoming Events
          </button>

          {isAuthenticated && (
            <button
              type="button"
              onClick={() => navigate('bookings')}
              aria-current={activeTab === 'bookings' ? 'page' : undefined}
              className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold transition ${
                activeTab === 'bookings'
                  ? 'bg-[#a3e635] text-[#092218] shadow-xs'
                  : 'text-[#d9ece1] hover:bg-[#194c39] hover:text-white'
              }`}
            >
              <Ticket className="h-4 w-4" aria-hidden="true" />
              My Bookings
            </button>
          )}

          {isAdmin && (
            <button
              type="button"
              onClick={() => navigate('admin')}
              aria-current={activeTab === 'admin' ? 'page' : undefined}
              className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold transition ${
                activeTab === 'admin'
                  ? 'bg-[#a3e635] text-[#092218] shadow-xs'
                  : 'text-[#d9ece1] hover:bg-[#194c39] hover:text-white'
              }`}
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              Admin Studio
            </button>
          )}
        </nav>

        <div className="hidden items-center gap-2.5 md:flex">
          {isAuthenticated && user ? (
            <>
              <div className="flex items-center gap-2 rounded-xl border border-[#245c46] bg-[#154533] px-3 py-1.5 text-sm">
                <UserIcon className="h-4 w-4 shrink-0 text-[#a3e635]" aria-hidden="true" />
                <span className="max-w-[140px] truncate font-medium text-white">
                  {user.name}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                    isAdmin
                      ? 'bg-[#a3e635] text-[#092218]'
                      : 'bg-[#215c45] text-[#d9ece1]'
                  }`}
                >
                  {user.role}
                </span>
              </div>
              <button
                type="button"
                onClick={logout}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#2c6b52] px-3 py-2 text-sm font-semibold text-[#eaf4ee] transition hover:bg-[#194c39]"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Sign out
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="rounded-xl px-3.5 py-2 text-sm font-semibold text-[#e6f3ec] transition hover:bg-[#194c39]"
              >
                Sign in
              </button>
              <button
                type="button"
                onClick={() => onOpenAuth('register')}
                className="rounded-xl bg-[#a3e635] px-4 py-2 text-sm font-bold text-[#092218] shadow-xs transition hover:bg-[#bef264]"
              >
                Create account
              </button>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          className="inline-flex shrink-0 items-center justify-center rounded-xl p-2 text-[#eaf4ee] transition hover:bg-[#194c39] md:hidden"
        >
          {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-[#1c4b39] bg-[#12402f] px-4 py-3 md:hidden">
          <div className="flex flex-col gap-1.5">
            <button
              type="button"
              onClick={() => navigate('events')}
              aria-current={activeTab === 'events' ? 'page' : undefined}
              className={`flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold ${
                activeTab === 'events'
                  ? 'bg-[#a3e635] text-[#092218]'
                  : 'text-[#eaf4ee] hover:bg-[#194c39]'
              }`}
            >
              <CalendarDays className="h-4 w-4" aria-hidden="true" />
              Upcoming Events
            </button>

            {isAuthenticated && (
              <button
                type="button"
                onClick={() => navigate('bookings')}
                aria-current={activeTab === 'bookings' ? 'page' : undefined}
                className={`flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold ${
                  activeTab === 'bookings'
                    ? 'bg-[#a3e635] text-[#092218]'
                    : 'text-[#eaf4ee] hover:bg-[#194c39]'
                }`}
              >
                <Ticket className="h-4 w-4" aria-hidden="true" />
                My Bookings
              </button>
            )}

            {isAdmin && (
              <button
                type="button"
                onClick={() => navigate('admin')}
                aria-current={activeTab === 'admin' ? 'page' : undefined}
                className={`flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold ${
                  activeTab === 'admin'
                    ? 'bg-[#a3e635] text-[#092218]'
                    : 'text-[#eaf4ee] hover:bg-[#194c39]'
                }`}
              >
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                Admin Studio
              </button>
            )}

            <div className="mt-2 border-t border-[#1e5742] pt-2.5">
              {isAuthenticated && user ? (
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0 text-sm">
                    <p className="truncate font-semibold text-white">{user.name}</p>
                    <p className="truncate text-xs text-[#b7d6c5]">{user.email}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      logout();
                      setMobileOpen(false);
                    }}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#2c6b52] px-3 py-2 text-xs font-semibold text-white hover:bg-[#194c39]"
                  >
                    <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                    Sign out
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      onOpenAuth('login');
                    }}
                    className="rounded-xl border border-[#2c6b52] px-3 py-2 text-sm font-semibold text-white"
                  >
                    Sign in
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      onOpenAuth('register');
                    }}
                    className="rounded-xl bg-[#a3e635] px-3 py-2 text-sm font-bold text-[#092218]"
                  >
                    Create account
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}

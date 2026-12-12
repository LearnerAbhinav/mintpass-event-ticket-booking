import { MapPin, RotateCcw, Search, SlidersHorizontal, Tag, X } from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { SUPPORTED_CURRENCIES } from '../lib/format';
import { EventSearchFilters, SupportedCurrency } from '../types/api';

interface EventFiltersProps {
  filters: EventSearchFilters;
  onApply: (next: EventSearchFilters) => void;
  onReset: () => void;
  loading: boolean;
}

/** Multi-criteria event search bar with expandable IST date-range, price, and currency filters. */
export function EventFilters({ filters, onApply, onReset, loading }: EventFiltersProps) {
  const [draft, setDraft] = useState<EventSearchFilters>(filters);
  const [showAdvanced, setShowAdvanced] = useState(false);

  useEffect(() => {
    setDraft(filters);
  }, [filters]);

  const rawEntries: Array<{ key: keyof EventSearchFilters; label: string } | null> = [
    filters.name ? { key: 'name', label: `Name: ${filters.name}` } : null,
    filters.venue ? { key: 'venue', label: `Venue: ${filters.venue}` } : null,
    filters.category ? { key: 'category', label: `Category: ${filters.category}` } : null,
    filters.currency ? { key: 'currency', label: `Currency: ${filters.currency}` } : null,
    filters.minPrice
      ? {
          key: 'minPrice',
          label: `Min: ${filters.minPrice}${filters.currency ? ` ${filters.currency}` : ''}`,
        }
      : null,
    filters.maxPrice
      ? {
          key: 'maxPrice',
          label: `Max: ${filters.maxPrice}${filters.currency ? ` ${filters.currency}` : ''}`,
        }
      : null,
    filters.startDate
      ? { key: 'startDate', label: `From: ${filters.startDate.replace('T', ' ')} IST` }
      : null,
    filters.endDate
      ? { key: 'endDate', label: `To: ${filters.endDate.replace('T', ' ')} IST` }
      : null,
  ];
  const activeEntries = rawEntries.filter(
    (item): item is { key: keyof EventSearchFilters; label: string } => item !== null
  );

  const advancedCount = [
    filters.currency,
    filters.minPrice,
    filters.maxPrice,
    filters.startDate,
    filters.endDate,
  ].filter((v) => Boolean(v && String(v).trim())).length;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onApply(draft);
  };

  const handleClearAll = () => {
    setDraft({});
    onReset();
  };

  const handleRemoveChip = (key: keyof EventSearchFilters) => {
    const next = { ...filters };
    delete next[key];
    setDraft(next);
    const hasRemaining = Object.values(next).some((v) => Boolean(v && String(v).trim()));
    if (hasRemaining) {
      onApply(next);
    } else {
      onReset();
    }
  };

  return (
    <section
      aria-label="Search and filter upcoming events"
      className="rounded-2xl border border-[#d6e4db] bg-white p-4 shadow-xs sm:p-5"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-end">
          <div className="md:col-span-5">
            <label
              htmlFor="filter-name"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#335747]"
            >
              Event name
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#648273]"
                aria-hidden="true"
              />
              <input
                id="filter-name"
                type="text"
                value={draft.name ?? ''}
                onChange={(e) => setDraft((prev) => ({ ...prev, name: e.target.value }))}
                placeholder="Search title (e.g. Summit, Jazz, Postgres)..."
                className="w-full rounded-xl border border-[#cadad0] bg-[#f9fcfa] py-2.5 pr-3.5 pl-10 text-sm text-[#0d241b] placeholder-[#738d80] transition focus:border-[#0f3829] focus:bg-white"
              />
            </div>
          </div>

          <div className="md:col-span-3">
            <label
              htmlFor="filter-venue"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#335747]"
            >
              Venue
            </label>
            <div className="relative">
              <MapPin
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#648273]"
                aria-hidden="true"
              />
              <input
                id="filter-venue"
                type="text"
                value={draft.venue ?? ''}
                onChange={(e) => setDraft((prev) => ({ ...prev, venue: e.target.value }))}
                placeholder="City or hall"
                className="w-full rounded-xl border border-[#cadad0] bg-[#f9fcfa] py-2.5 pr-3 pl-9 text-sm text-[#0d241b] placeholder-[#738d80] transition focus:border-[#0f3829] focus:bg-white"
              />
            </div>
          </div>

          <div className="md:col-span-2">
            <label
              htmlFor="filter-category"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#335747]"
            >
              Category
            </label>
            <div className="relative">
              <Tag
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#648273]"
                aria-hidden="true"
              />
              <input
                id="filter-category"
                type="text"
                value={draft.category ?? ''}
                onChange={(e) => setDraft((prev) => ({ ...prev, category: e.target.value }))}
                placeholder="Workshop..."
                className="w-full rounded-xl border border-[#cadad0] bg-[#f9fcfa] py-2.5 pr-3 pl-9 text-sm text-[#0d241b] placeholder-[#738d80] transition focus:border-[#0f3829] focus:bg-white"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 md:col-span-2 md:justify-end">
            <button
              type="button"
              onClick={() => setShowAdvanced((prev) => !prev)}
              aria-expanded={showAdvanced}
              className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-sm font-semibold transition md:flex-none ${
                showAdvanced || advancedCount > 0
                  ? 'border-[#0f3829] bg-[#eef5f0] text-[#0f3829]'
                  : 'border-[#cadad0] bg-white text-[#284c3c] hover:bg-[#f4f9f6]'
              }`}
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
              <span className="md:hidden lg:inline">Ranges</span>
              {advancedCount > 0 && (
                <span className="rounded-full bg-[#0f3829] px-1.5 py-0.5 text-[11px] font-bold text-[#a3e635]">
                  {advancedCount}
                </span>
              )}
            </button>

            <button
              type="submit"
              disabled={loading}
              className="flex-1 rounded-xl bg-[#0f3829] px-4 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-[#194c39] disabled:opacity-60 md:flex-none"
            >
              Search
            </button>
          </div>
        </div>

        {showAdvanced && (
          <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#e3ede7] bg-[#f8fbf9] p-3.5 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <label
                htmlFor="filter-start-date"
                className="mb-1 block text-xs font-semibold text-[#335747]"
              >
                From date &amp; time (IST)
              </label>
              <input
                id="filter-start-date"
                type="datetime-local"
                value={draft.startDate ?? ''}
                onChange={(e) => setDraft((prev) => ({ ...prev, startDate: e.target.value }))}
                className="w-full rounded-xl border border-[#cadad0] bg-white px-3 py-2 text-sm text-[#0d241b]"
              />
            </div>

            <div>
              <label
                htmlFor="filter-end-date"
                className="mb-1 block text-xs font-semibold text-[#335747]"
              >
                To date &amp; time (IST)
              </label>
              <input
                id="filter-end-date"
                type="datetime-local"
                value={draft.endDate ?? ''}
                onChange={(e) => setDraft((prev) => ({ ...prev, endDate: e.target.value }))}
                className="w-full rounded-xl border border-[#cadad0] bg-white px-3 py-2 text-sm text-[#0d241b]"
              />
            </div>

            <div>
              <label
                htmlFor="filter-currency"
                className="mb-1 block text-xs font-semibold text-[#335747]"
              >
                Currency
              </label>
              <select
                id="filter-currency"
                value={draft.currency ?? ''}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    currency: e.target.value as SupportedCurrency | '',
                  }))
                }
                className="w-full rounded-xl border border-[#cadad0] bg-white px-3 py-2 text-sm text-[#0d241b]"
              >
                <option value="">All currencies</option>
                {SUPPORTED_CURRENCIES.map((code) => (
                  <option key={code} value={code}>
                    {code}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="filter-min-price"
                className="mb-1 block text-xs font-semibold text-[#335747]"
              >
                Min price
              </label>
              <input
                id="filter-min-price"
                type="number"
                min="0"
                step="0.01"
                value={draft.minPrice ?? ''}
                onChange={(e) => setDraft((prev) => ({ ...prev, minPrice: e.target.value }))}
                placeholder="0.00"
                className="w-full rounded-xl border border-[#cadad0] bg-white px-3 py-2 font-mono text-sm text-[#0d241b]"
              />
            </div>

            <div>
              <label
                htmlFor="filter-max-price"
                className="mb-1 block text-xs font-semibold text-[#335747]"
              >
                Max price
              </label>
              <input
                id="filter-max-price"
                type="number"
                min="0"
                step="0.01"
                value={draft.maxPrice ?? ''}
                onChange={(e) => setDraft((prev) => ({ ...prev, maxPrice: e.target.value }))}
                placeholder="5000.00"
                className="w-full rounded-xl border border-[#cadad0] bg-white px-3 py-2 font-mono text-sm text-[#0d241b]"
              />
            </div>
          </div>
        )}

        {activeEntries.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-t border-[#e8f1eb] pt-3">
            <span className="text-xs font-semibold text-[#526d60]">Active filters:</span>
            {activeEntries.map((entry) => (
              <button
                key={entry.key}
                type="button"
                onClick={() => handleRemoveChip(entry.key)}
                className="inline-flex items-center gap-1 rounded-full border border-[#c9dcd0] bg-[#eef5f0] px-2.5 py-1 text-xs font-medium text-[#1b4635] transition hover:bg-[#dfece4]"
              >
                <span>{entry.label}</span>
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            ))}
            <button
              type="button"
              onClick={handleClearAll}
              className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-[#2d5644] hover:text-[#0f3829] hover:underline"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset all
            </button>
          </div>
        )}
      </form>
    </section>
  );
}

import type { SupportedCurrency } from '../types/api.ts';

export const DISPLAY_TIMEZONE = 'Asia/Kolkata';
export const DISPLAY_TIMEZONE_LABEL = 'IST';
export const DISPLAY_UTC_OFFSET = '+05:30';

export const SUPPORTED_CURRENCIES: SupportedCurrency[] = ['INR', 'USD', 'EUR', 'GBP'];

const currencyFormatters: Record<SupportedCurrency, Intl.NumberFormat> = {
  USD: new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }),
  INR: new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }),
  EUR: new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }),
  GBP: new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'GBP',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }),
};

const dateTimeFormatter = new Intl.DateTimeFormat('en-US', {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  timeZone: DISPLAY_TIMEZONE,
});

const dateTimeInputPartsFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: DISPLAY_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

/** Formats an amount in the event's or booking's currency (`INR`, `USD`, `EUR`, or `GBP`). */
export function formatCurrency(
  amount: number,
  currency: SupportedCurrency = 'USD'
): string {
  const formatter = currencyFormatters[currency] ?? currencyFormatters.USD;
  return formatter.format(amount);
}

/** Formats a UTC ISO timestamp in `Asia/Kolkata` (`IST`) with an explicit `IST` suffix. */
export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return `${dateTimeFormatter.format(date)} ${DISPLAY_TIMEZONE_LABEL}`;
}

/** Returns `true` if the event timestamp is invalid or has already passed. */
export function hasEventStarted(iso: string): boolean {
  const ts = Date.parse(iso);
  return Number.isNaN(ts) || ts <= Date.now();
}

/** Converts a UTC ISO timestamp into an `IST` `YYYY-MM-DDTHH:mm` value for `<input type="datetime-local">`. */
export function toDisplayDateTimeInput(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';

  const parts = dateTimeInputPartsFormatter.formatToParts(date);
  const lookup = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? '';

  const year = lookup('year');
  const month = lookup('month');
  const day = lookup('day');
  const rawHour = lookup('hour');
  const hour = rawHour === '24' ? '00' : rawHour;
  const minute = lookup('minute');

  return `${year}-${month}-${day}T${hour}:${minute}`;
}

/** Parses an `IST` (`+05:30`) `datetime-local` input string into a UTC ISO-8601 string for the API. */
export function parseDisplayDateTimeToIso(localInput: string): string {
  const trimmed = localInput.trim();
  if (!trimmed) return '';
  if (/[zZ]|[+-]\d{2}:\d{2}$/.test(trimmed)) {
    return new Date(trimmed).toISOString();
  }
  const normalized = trimmed.length === 16 ? `${trimmed}:00` : trimmed;
  return new Date(`${normalized}${DISPLAY_UTC_OFFSET}`).toISOString();
}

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

export function formatCurrency(
  amount: number,
  currency: SupportedCurrency = 'USD'
): string {
  const formatter = currencyFormatters[currency] ?? currencyFormatters.USD;
  return formatter.format(amount);
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return `${dateTimeFormatter.format(date)} ${DISPLAY_TIMEZONE_LABEL}`;
}

export function hasEventStarted(iso: string): boolean {
  const ts = Date.parse(iso);
  return Number.isNaN(ts) || ts <= Date.now();
}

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

export function parseDisplayDateTimeToIso(localInput: string): string {
  const trimmed = localInput.trim();
  if (!trimmed) return '';
  if (/[zZ]|[+-]\d{2}:\d{2}$/.test(trimmed)) {
    return new Date(trimmed).toISOString();
  }
  const normalized = trimmed.length === 16 ? `${trimmed}:00` : trimmed;
  return new Date(`${normalized}${DISPLAY_UTC_OFFSET}`).toISOString();
}

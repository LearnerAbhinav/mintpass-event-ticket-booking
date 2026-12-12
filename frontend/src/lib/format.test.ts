import assert from 'node:assert/strict';
import test from 'node:test';
import {
  formatCurrency,
  formatDateTime,
  parseDisplayDateTimeToIso,
  toDisplayDateTimeInput,
} from './format.ts';

test('formatCurrency formats INR, USD, EUR, and GBP cleanly', () => {
  assert.equal(formatCurrency(2499, 'INR'), '₹2,499.00');
  assert.equal(formatCurrency(45.5, 'USD'), '$45.50');
  assert.equal(formatCurrency(80, 'EUR'), '€80.00');
  assert.equal(formatCurrency(60, 'GBP'), '£60.00');
});

test('formatDateTime displays timestamps in Asia/Kolkata with explicit IST label', () => {
  const isoUtc = '2026-12-26T04:30:00.000Z';
  assert.equal(formatDateTime(isoUtc), 'Sat, Dec 26, 2026, 10:00 AM IST');
});

test('toDisplayDateTimeInput and parseDisplayDateTimeToIso round-trip in IST', () => {
  const input = '2026-12-26T19:30';
  const iso = parseDisplayDateTimeToIso(input);
  assert.equal(iso, '2026-12-26T14:00:00.000Z');
  assert.equal(toDisplayDateTimeInput(iso), input);
});

test('converts Austin CST evening timestamp accurately to IST display and input', () => {
  const austinEveningIso = new Date('2027-01-10T19:30:00-06:00').toISOString();
  assert.equal(austinEveningIso, '2027-01-11T01:30:00.000Z');
  assert.equal(formatDateTime(austinEveningIso), 'Mon, Jan 11, 2027, 7:00 AM IST');
  assert.equal(toDisplayDateTimeInput(austinEveningIso), '2027-01-11T07:00');
});

import { describe, expect, it } from 'vitest';
import { discountPercent, formatBDT, formatDate, fromDhakaInput, toDhakaInput } from './formatters';

describe('formatBDT', () => {
  it.each([
    [0, '৳0'],
    [1250, '৳1,250'],
    [99.5, '৳99.50'],
    [1250.25, '৳1,250.25'],
    ['3000.00', '৳3,000'], // the API may send DECIMAL columns as strings
  ])('formats %s as %s', (input, expected) => {
    expect(formatBDT(input)).toBe(expected);
  });
});

describe('formatDate', () => {
  it('shows UTC timestamps on the Dhaka calendar day', () => {
    expect(formatDate('2026-12-11T17:59:00Z')).toBe('Dec 11, 2026');
    expect(formatDate('2026-12-11T18:00:00Z')).toBe('Dec 12, 2026');
  });
});

describe('datetime-local inputs', () => {
  it('hold Dhaka time for a UTC timestamp', () => {
    expect(toDhakaInput('2026-12-31T18:30:00.000Z')).toBe('2027-01-01T00:30');
    expect(fromDhakaInput('2027-01-01T00:30')).toBe('2026-12-31T18:30:00.000Z');
  });
});

describe('discountPercent', () => {
  it.each([
    [100, 85, 15],
    [3850, 3450, 10], // never overstates the discount
    [99.9, 79.92, 20], // no floating-point loss
    [1000, 995, 0],
  ])('%d to %d is %d%%', (price, salePrice, expected) => {
    expect(discountPercent(price, salePrice)).toBe(expected);
  });
});

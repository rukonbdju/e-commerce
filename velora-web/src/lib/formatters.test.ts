import { describe, expect, it } from 'vitest';
import { formatBDT, formatDate } from './formatters';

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

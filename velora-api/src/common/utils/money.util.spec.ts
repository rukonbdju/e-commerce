import { formatBdt, percentOf, toMoney } from './money.util';

describe('money', () => {
  it('rounds away floating-point errors', () => {
    expect(toMoney(0.1 + 0.2)).toBe(0.3);
  });

  it.each([
    [6900, 10, 690],
    [1.15, 50, 0.58], // 0.575 exactly; floating point makes it 0.5749999
    [99.99, 12.5, 12.5],
  ])('takes a percentage of %d at %d%%', (amount, percent, expected) => {
    expect(percentOf(amount, percent)).toBe(expected);
  });

  it.each([
    [1500, '৳1,500'],
    [1250.5, '৳1,250.50'],
  ])('formats %d as %s', (amount, expected) => {
    expect(formatBdt(amount)).toBe(expected);
  });
});

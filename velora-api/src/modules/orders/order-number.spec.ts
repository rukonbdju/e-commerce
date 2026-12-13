import { nextOrderNumber, orderNumberStart } from './order-number';

describe('order number', () => {
  it('uses the day in Dhaka, 6 hours ahead of UTC', () => {
    expect(orderNumberStart('VLR', new Date('2026-12-11T17:59:59Z'))).toBe('VLR-20261211-');
    expect(orderNumberStart('VLR', new Date('2026-12-11T18:00:00Z'))).toBe('VLR-20261212-');
  });

  it.each([
    [undefined, 'VLR-20261211-0001'],
    ['VLR-20261211-0009', 'VLR-20261211-0010'],
    ['VLR-20261211-9999', 'VLR-20261211-10000'],
    ['VLR-20261211-10000', 'VLR-20261211-10001'],
  ])('after %p comes %p', (previous, next) => {
    expect(nextOrderNumber('VLR-20261211-', previous)).toBe(next);
  });
});

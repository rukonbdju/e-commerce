import { couponProblem, discountFor, type CouponTerms } from './coupon-rules';

const START = new Date('2026-12-01T00:00:00Z');
const END = new Date('2026-12-31T18:00:00Z');
const NOW = new Date('2026-12-13T00:00:00Z');

const coupon = (values: Partial<CouponTerms> = {}): CouponTerms => ({
  discountType: 'PERCENTAGE',
  discountValue: 10,
  minOrderValue: 1500,
  maxDiscountCap: null,
  maxUses: null,
  usedCount: 0,
  startsAt: START,
  expiresAt: END,
  isActive: true,
  ...values,
});

describe('couponProblem', () => {
  it('accepts a coupon up to each limit', () => {
    expect(couponProblem(coupon(), 1500, NOW)).toBeNull();
    expect(couponProblem(coupon(), 1500, START)).toBeNull();
    expect(couponProblem(coupon(), 1500, END)).toBeNull();
    expect(couponProblem(coupon({ maxUses: 5, usedCount: 4 }), 1500, NOW)).toBeNull();
  });

  it('gives the reason a coupon is refused', () => {
    const later = new Date(END.getTime() + 1);
    const earlier = new Date(START.getTime() - 1);
    expect(couponProblem(coupon({ isActive: false }), 1500, NOW)).toBe('Invalid coupon code');
    expect(couponProblem(coupon(), 1500, earlier)).toBe('Coupon is not active yet');
    expect(couponProblem(coupon(), 1500, later)).toBe('Coupon expired');
    expect(couponProblem(coupon({ maxUses: 5, usedCount: 5 }), 1500, NOW)).toBe(
      'Coupon usage limit reached',
    );
    expect(couponProblem(coupon(), 1499.99, NOW)).toBe('Minimum order ৳1,500 required');
  });
});

describe('discountFor', () => {
  it('takes a percentage, up to the cap', () => {
    expect(discountFor(coupon(), 6900)).toBe(690);
    expect(discountFor(coupon({ maxDiscountCap: 500 }), 6900)).toBe(500);
    expect(discountFor(coupon({ maxDiscountCap: 500 }), 2000)).toBe(200);
  });

  it('never exceeds the subtotal', () => {
    const fixed = coupon({ discountType: 'FIXED', discountValue: 300 });
    expect(discountFor(fixed, 1000)).toBe(300);
    expect(discountFor(fixed, 250)).toBe(250);
    expect(discountFor(coupon({ discountValue: 100 }), 250)).toBe(250);
  });
});

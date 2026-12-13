import { formatBdt, percentOf } from '../../common/utils/money.util';
import type { Coupon } from '../../database/models';

export type CouponTerms = Pick<
  Coupon,
  | 'discountType'
  | 'discountValue'
  | 'minOrderValue'
  | 'maxDiscountCap'
  | 'maxUses'
  | 'usedCount'
  | 'startsAt'
  | 'expiresAt'
  | 'isActive'
>;

export const UNKNOWN_COUPON = 'Invalid coupon code';

/** Why the coupon can't be used, in words for the customer, or null if it can. */
export function couponProblem(coupon: CouponTerms, subtotal: number, now: Date): string | null {
  // Says nothing about switched-off codes, as if they did not exist.
  if (!coupon.isActive) return UNKNOWN_COUPON;
  if (now < coupon.startsAt) return 'Coupon is not active yet';
  if (now > coupon.expiresAt) return 'Coupon expired';
  if (coupon.maxUses !== null && coupon.usedCount >= coupon.maxUses) {
    return 'Coupon usage limit reached';
  }
  if (subtotal < coupon.minOrderValue) {
    return `Minimum order ${formatBdt(coupon.minOrderValue)} required`;
  }
  return null;
}

/** The cap is only for percentages. */
export function discountFor(
  { discountType, discountValue, maxDiscountCap }: CouponTerms,
  subtotal: number,
): number {
  const discount =
    discountType === 'FIXED'
      ? discountValue
      : Math.min(percentOf(subtotal, discountValue), maxDiscountCap ?? Infinity);
  return Math.min(discount, subtotal);
}

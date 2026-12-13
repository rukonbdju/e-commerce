import { toMoney } from '../../common/utils/money.util';

interface TotalsInput {
  subtotal: number;
  discount: number;
  /** The delivery zone's charge. */
  charge: number;
  /** Null turns free delivery off. */
  freeDeliveryThreshold: number | null;
}

/** What the customer pays in cash (BR-02). Free delivery looks at the discounted subtotal (BR-08). */
export function orderTotals({ subtotal, discount, charge, freeDeliveryThreshold }: TotalsInput) {
  const net = toMoney(Math.max(0, subtotal - discount));
  const isFree = freeDeliveryThreshold !== null && net >= freeDeliveryThreshold;
  const deliveryCharge = isFree ? 0 : charge;
  return {
    subtotal,
    discountAmount: toMoney(subtotal - net),
    deliveryCharge,
    totalPayable: toMoney(net + deliveryCharge),
  };
}

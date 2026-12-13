import { orderTotals } from './order-totals';

const totals = (subtotal: number, discount = 0, freeDeliveryThreshold: number | null = 3000) =>
  orderTotals({ subtotal, discount, charge: 140, freeDeliveryThreshold });

describe('orderTotals', () => {
  it('charges delivery below the threshold only (TC-CHK-04)', () => {
    expect(totals(2000)).toEqual({
      subtotal: 2000,
      discountAmount: 0,
      deliveryCharge: 140,
      totalPayable: 2140,
    });
    expect(totals(2999.99).deliveryCharge).toBe(140);
    expect(totals(3000).deliveryCharge).toBe(0);
    expect(totals(3200).totalPayable).toBe(3200);
  });

  it('compares the threshold with the subtotal after the coupon (BR-08)', () => {
    expect(totals(3200, 300)).toMatchObject({ deliveryCharge: 140, totalPayable: 3040 });
    expect(totals(3300, 300)).toMatchObject({ deliveryCharge: 0, totalPayable: 3000 });
  });

  it('has no free delivery when the threshold is null', () => {
    expect(totals(9000, 0, null).deliveryCharge).toBe(140);
  });

  it('never goes below the delivery charge', () => {
    expect(totals(100, 500).totalPayable).toBe(140);
  });

  it('adds without floating-point errors', () => {
    expect(
      orderTotals({ subtotal: 0.3, discount: 0.1, charge: 0.1, freeDeliveryThreshold: null })
        .totalPayable,
    ).toBe(0.3);
  });
});

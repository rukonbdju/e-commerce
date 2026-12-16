'use client';

import { useEffect } from 'react';
import { Icon } from '@/components/ui/icons';
import { syncCart } from '@/lib/cart';
import { useCart } from '@/store/cart';
import { CartContents, CartSummary } from './cart-contents';

/** The bag as a page, with prices and stock checked again on every visit. */
export function CartView() {
  const hasItems = useCart(({ cart }) => cart !== null && cart.items.length > 0);

  useEffect(() => {
    // The layout loads the first one; this is for coming from another page.
    if (useCart.getState().cart) void syncCart();
  }, []);

  return (
    <div className={hasItems ? 'lg:grid lg:grid-cols-[1fr_24rem] lg:items-start lg:gap-12' : ''}>
      <div className={hasItems ? 'rounded border border-line bg-surface p-4 md:p-6' : ''}>
        <CartContents />
      </div>
      {hasItems && (
        <section
          aria-label="Summary"
          className="mt-6 rounded border border-line bg-surface p-6 lg:sticky lg:top-24 lg:mt-0"
        >
          <h2 className="mb-4 heading-sm">Order summary</h2>
          <CartSummary />
          <ul className="mt-5 space-y-2 border-t border-line pt-5 body-sm text-ink-soft">
            <li className="flex items-center gap-2.5">
              <Icon name="cash" className="size-4 text-gold-text" />
              Pay in cash when your parcel arrives
            </li>
            <li className="flex items-center gap-2.5">
              <Icon name="return" className="size-4 text-gold-text" />
              Return your complete order within 7 days
            </li>
          </ul>
        </section>
      )}
    </div>
  );
}

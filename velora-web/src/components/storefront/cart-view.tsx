'use client';

import { useEffect } from 'react';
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
    <div className={hasItems ? 'lg:grid lg:grid-cols-[1fr_22rem] lg:items-start lg:gap-12' : ''}>
      <CartContents />
      {hasItems && (
        <section
          aria-label="Summary"
          className="mt-6 border border-line bg-surface p-5 lg:sticky lg:top-24 lg:mt-0"
        >
          <CartSummary />
        </section>
      )}
    </div>
  );
}

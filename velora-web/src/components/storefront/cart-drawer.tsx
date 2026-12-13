'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { Drawer } from '@/components/ui/drawer';
import { setCartDrawer, useCart } from '@/store/cart';
import { CartContents, CartSummary } from './cart-contents';

const close = () => setCartDrawer(false);

/** Opens after adding to the bag. Mounted once, in the storefront layout. */
export function CartDrawer() {
  const open = useCart(({ drawerOpen }) => drawerOpen);
  const count = useCart(({ cart }) => cart?.itemsCount ?? 0);
  const pathname = usePathname();

  useEffect(() => close, [pathname]); // also covers the browser's back button

  if (!open) return null;
  return (
    <Drawer
      title={count > 0 ? `Your Bag (${count})` : 'Your Bag'}
      onClose={close}
      footer={
        count > 0 && (
          <>
            <CartSummary onNavigate={close} />
            <Link
              href="/cart"
              onClick={close}
              className="mt-2 flex min-h-11 items-center justify-center text-sm underline underline-offset-4"
            >
              View bag
            </Link>
          </>
        )
      }
    >
      <CartContents onNavigate={close} />
    </Drawer>
  );
}

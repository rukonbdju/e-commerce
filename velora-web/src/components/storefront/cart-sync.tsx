'use client';

import { useEffect } from 'react';
import { CART_TOKEN_KEY, syncCart } from '@/lib/cart';
import { useAuth } from '@/store/auth';

/** Keeps the bag up to date: on load, when someone logs in or out, and after using another tab. */
export function CartSync() {
  const customerId = useAuth(({ session }) =>
    session?.user.role === 'CUSTOMER' ? session.user.id : null,
  );

  useEffect(() => {
    void syncCart();
  }, [customerId]);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') void syncCart();
    };
    const onStorage = ({ key }: StorageEvent) => {
      if (key === CART_TOKEN_KEY) void syncCart();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('storage', onStorage);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  return null;
}

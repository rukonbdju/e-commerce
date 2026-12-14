'use client';

import { useEffect } from 'react';
import { restoreSession } from '@/lib/api-client';
import { CART_TOKEN_KEY, isCustomer, syncCart } from '@/lib/cart';
import { readStored } from '@/lib/storage';
import { CUSTOMER_KEY, setSession, useAuth } from '@/store/auth';

const customerIdNow = () => {
  const user = useAuth.getState().session?.user;
  return user?.role === 'CUSTOMER' ? user.id : null;
};

/** Loads the bag, after bringing back the session of a customer who reloaded the page. */
async function sync(): Promise<void> {
  if (!useAuth.getState().session && readStored('local', CUSTOMER_KEY)) {
    await restoreSession().catch(() => {}); // shows the guest's bag instead
    if (isCustomer()) return; // the new customer ID loads it
  }
  await syncCart();
}

/**
 * Keeps the customer's session and the bag up to date: on load, when someone logs in or out,
 * and after using another tab.
 */
export function CartSync() {
  const customerId = useAuth(({ session }) =>
    session?.user.role === 'CUSTOMER' ? session.user.id : null,
  );

  useEffect(() => {
    void sync();
  }, [customerId]);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') void sync();
    };
    const onStorage = ({ key, newValue }: StorageEvent) => {
      if (key === CART_TOKEN_KEY) void syncCart();
      if (key !== CUSTOMER_KEY || newValue === String(customerIdNow())) return;
      if (newValue) void restoreSession().catch(() => {});
      else if (isCustomer()) setSession(null);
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

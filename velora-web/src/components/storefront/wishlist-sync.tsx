'use client';

import { useEffect } from 'react';
import { syncWishlist } from '@/lib/wishlist';
import { useAuth } from '@/store/auth';

/** Loads the wishlist when a customer appears. `CartSync` restores the session itself. */
export function WishlistSync() {
  const customerId = useAuth(({ session }) =>
    session?.user.role === 'CUSTOMER' ? session.user.id : null,
  );

  useEffect(() => {
    void syncWishlist();
  }, [customerId]);

  return null;
}

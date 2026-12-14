'use client';

import { useRouter } from 'next/navigation';
import { useAction } from '@/hooks/use-api';
import { isCustomer } from '@/lib/cart';
import { setWishlisted } from '@/lib/wishlist';
import { showToast } from '@/store/toast';
import { useWishlist } from '@/store/wishlist';
import { WishlistButton } from './wishlist-button';

/** Saves a product to the customer's wishlist. Guests have to log in first. */
export function WishlistHeart({
  productId,
  productName,
}: {
  productId: number;
  productName: string;
}) {
  const router = useRouter();
  const wishlisted = useWishlist(
    ({ loaded, changes }) => changes[productId] ?? loaded.includes(productId),
  );
  const { busy, run } = useAction();

  async function toggle() {
    if (busy) return;
    if (!isCustomer()) {
      const here = window.location.pathname + window.location.search;
      router.push(`/login?next=${encodeURIComponent(here)}`);
      return;
    }
    const error = await run(() => setWishlisted(productId, !wishlisted));
    if (error) showToast(error.message, 'error');
  }

  return (
    <WishlistButton
      productName={productName}
      wishlisted={wishlisted}
      onToggle={() => void toggle()}
    />
  );
}

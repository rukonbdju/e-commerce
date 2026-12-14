import type { Metadata } from 'next';
import { WishlistView } from '@/components/storefront/wishlist-view';

export const metadata: Metadata = { title: 'Your wishlist' };

export default function WishlistPage() {
  return (
    <>
      <h1 className="mb-6 heading-lg">Your wishlist</h1>
      <WishlistView />
    </>
  );
}

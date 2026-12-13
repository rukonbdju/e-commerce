import type { Metadata } from 'next';
import { CartView } from '@/components/storefront/cart-view';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Your Bag',
  robots: { index: false, follow: false },
};

export default function CartPage() {
  return (
    <div className="container-page py-6 lg:py-10">
      <h1 className="mb-6 heading-lg">Your Bag</h1>
      <CartView />
    </div>
  );
}

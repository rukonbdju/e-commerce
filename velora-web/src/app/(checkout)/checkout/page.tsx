import type { Metadata } from 'next';
import { CheckoutView } from '@/components/storefront/checkout-view';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Checkout',
  robots: { index: false, follow: false },
};

export default function CheckoutPage() {
  return (
    <div className="container-page py-6 lg:py-10">
      <h1 className="mb-6 heading-lg">Checkout</h1>
      <CheckoutView />
    </div>
  );
}

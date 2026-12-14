import type { Metadata } from 'next';
import { TrackOrder } from '@/components/storefront/track-order';

export const metadata: Metadata = {
  title: 'Track your order',
  description: 'See where your order is with its number and your phone number.',
  alternates: { canonical: '/track-order' },
};

export default function TrackOrderPage() {
  return (
    <div className="container-page py-8 lg:py-12">
      <div className="mb-8 text-center">
        <h1 className="heading-lg">Track your order</h1>
        <p className="mt-2 body-base text-ink-soft">
          Enter your order number and the phone number you ordered with.
        </p>
      </div>
      <TrackOrder />
    </div>
  );
}

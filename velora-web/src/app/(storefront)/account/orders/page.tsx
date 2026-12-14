import type { Metadata } from 'next';
import { AccountOrders } from '@/components/storefront/account-orders';

export const metadata: Metadata = { title: 'Your orders' };

export default function AccountOrdersPage() {
  return (
    <>
      <h1 className="mb-6 heading-lg">Your orders</h1>
      <AccountOrders />
    </>
  );
}

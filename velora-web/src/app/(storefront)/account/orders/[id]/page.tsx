import type { Metadata } from 'next';
import Link from 'next/link';
import { AccountOrder } from '@/components/storefront/account-order';

export const metadata: Metadata = { title: 'Order details' };

export default async function AccountOrderPage({ params }: PageProps<'/account/orders/[id]'>) {
  const { id } = await params;
  return (
    <>
      <Link
        href="/account/orders"
        className="inline-flex min-h-11 items-center body-sm underline underline-offset-4"
      >
        Your orders
      </Link>
      <h1 className="mb-6 heading-lg">Order details</h1>
      <AccountOrder id={id} />
    </>
  );
}

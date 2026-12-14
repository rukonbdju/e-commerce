import type { Metadata } from 'next';
import { AddressBook } from '@/components/storefront/address-book';

export const metadata: Metadata = { title: 'Saved addresses' };

export default function AddressesPage() {
  return (
    <>
      <h1 className="mb-6 heading-lg">Saved addresses</h1>
      <AddressBook />
    </>
  );
}

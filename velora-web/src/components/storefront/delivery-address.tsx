import type { OrderRequest } from '@/types/order';

type Address = Pick<
  OrderRequest,
  'recipientName' | 'phone' | 'streetAddress' | 'area' | 'district'
> & { postalCode?: string | null };

export function DeliveryAddress({ address }: { address: Address }) {
  return (
    <address className="mt-2 body-base wrap-anywhere text-ink-soft not-italic">
      {address.recipientName}, {address.phone}
      <br />
      {address.streetAddress}
      <br />
      {address.area}, {address.district}
      {address.postalCode && ` ${address.postalCode}`}
    </address>
  );
}

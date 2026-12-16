import type { ReactNode } from 'react';
import { formatBDT } from '@/lib/formatters';
import type { CartItem } from '@/types/cart';
import type { OrderTotals as Totals, TrackedOrder } from '@/types/order';
import { NoPhoto, ProductImage } from './product-image';

type Line = Pick<CartItem, 'id' | 'size' | 'color' | 'quantity' | 'lineTotal'> & {
  product: { name: string };
  image: { url: string } | null;
};

export const orderItemLine = (item: TrackedOrder['items'][number]): Line => ({
  id: item.id,
  product: { name: item.productNameSnapshot },
  image: item.imageUrlSnapshot ? { url: item.imageUrlSnapshot } : null,
  size: item.sizeSnapshot,
  color: item.colorSnapshot,
  quantity: item.quantity,
  lineTotal: item.lineTotal,
});

/** The items of an order, without controls. `note` adds a warning to an item. */
export function OrderLines<T extends Line>({
  items,
  note,
}: {
  items: T[];
  note?: (item: T) => string | null;
}) {
  return (
    <ul aria-label="Items" className="divide-y divide-line">
      {items.map((item) => {
        const warning = note?.(item);
        return (
          <li key={item.id} className="flex gap-3 py-3">
            <div className="relative aspect-3/4 w-14 shrink-0 self-start overflow-hidden rounded bg-subtle">
              {!item.image && <NoPhoto />}
              {item.image && (
                <ProductImage
                  src={item.image.url}
                  alt=""
                  fill
                  sizes="56px"
                  className="object-cover"
                />
              )}
            </div>
            <div className="min-w-0 grow">
              <p className="body-sm font-medium">{item.product.name}</p>
              <p className="text-xs text-ink-soft">
                {item.size} · {item.color} × {item.quantity}
              </p>
              {warning && <p className="mt-1 text-sm text-danger">{warning}</p>}
            </div>
            <p className="price-sm">{formatBDT(item.lineTotal)}</p>
          </li>
        );
      })}
    </ul>
  );
}

export function TotalRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt>{label}</dt>
      <dd className="text-right tabular-nums">{children}</dd>
    </div>
  );
}

export const deliveryPrice = (charge: number) => (charge === 0 ? 'FREE' : formatBDT(charge));

/** What an order costs, as the API calculated it. */
export function OrderTotals({
  order,
  isPayable = true,
}: {
  order: Totals;
  /** False once the customer has nothing left to pay. */
  isPayable?: boolean;
}) {
  return (
    <>
      <dl className="space-y-2 border-t border-line pt-4 body-base">
        <TotalRow label="Subtotal">{formatBDT(order.subtotal)}</TotalRow>
        {order.discountAmount > 0 && (
          <TotalRow label="Discount">-{formatBDT(order.discountAmount)}</TotalRow>
        )}
        <TotalRow label="Delivery">{deliveryPrice(order.deliveryCharge)}</TotalRow>
        <div className="flex items-baseline justify-between gap-4 border-t border-line pt-3">
          <dt className="font-medium">{isPayable ? 'Total payable in cash' : 'Total'}</dt>
          <dd className="price-lg">{formatBDT(order.totalPayable)}</dd>
        </div>
      </dl>
      <p className="mt-1 text-xs text-ink-soft">VAT included.</p>
    </>
  );
}

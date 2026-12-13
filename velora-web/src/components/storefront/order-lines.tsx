import type { ReactNode } from 'react';
import { formatBDT } from '@/lib/formatters';
import type { CartItem } from '@/types/cart';
import { ProductImage } from './product-image';

/** The items of an order, without controls. `note` adds a warning to an item. */
export function OrderLines({
  items,
  note,
}: {
  items: CartItem[];
  note?: (item: CartItem) => string | null;
}) {
  return (
    <ul aria-label="Items" className="divide-y divide-line">
      {items.map((item) => {
        const warning = note?.(item);
        return (
          <li key={item.id} className="flex gap-3 py-3">
            <div className="relative aspect-3/4 w-14 shrink-0 self-start overflow-hidden rounded bg-subtle">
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
              <p className="body-sm">{item.product.name}</p>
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

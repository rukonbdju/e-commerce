'use client';

import Link from 'next/link';
import { useState } from 'react';
import { buttonClass } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { LoadError } from '@/components/ui/load-error';
import { OrderBadge } from '@/components/ui/order-badge';
import { Pagination } from '@/components/ui/pagination';
import { Skeleton } from '@/components/ui/skeleton';
import { useQuery } from '@/hooks/use-api';
import { formatBDT, formatDate } from '@/lib/formatters';
import type { CustomerOrderListItem } from '@/types/order';

/** The customer's orders, newest first. `latest` shows only that many. */
export function AccountOrders({ latest }: { latest?: number }) {
  const [page, setPage] = useState(1);
  const { data, meta, error, loading, reload } = useQuery<CustomerOrderListItem[]>('/orders', {
    page,
    limit: latest ?? 10,
  });

  if (error && !loading) return <LoadError error={error} onRetry={reload} />;
  if (!data) return <Skeleton className="h-48" />;
  if (data.length === 0) {
    return (
      <EmptyState
        icon="bag"
        title="No orders yet"
        action={
          <Link href="/" className={buttonClass({ size: 'md' })}>
            Start shopping
          </Link>
        }
      >
        Your orders will appear here.
      </EmptyState>
    );
  }
  return (
    <div aria-busy={loading} className={loading ? 'opacity-60' : ''}>
      <ul className="divide-y divide-line border border-line bg-surface">
        {data.map(({ id, orderNumber, status, totalPayable, itemsCount, createdAt }) => (
          <li
            key={id}
            className="relative flex flex-wrap items-center justify-between gap-x-4 gap-y-2 p-4 hover:bg-subtle"
          >
            <div>
              {/* The link covers the whole row. */}
              <Link
                href={`/account/orders/${id}`}
                className="font-medium underline-offset-4 after:absolute after:inset-0 hover:underline"
              >
                {orderNumber}
              </Link>
              <p className="body-sm text-ink-soft">
                {formatDate(createdAt)} · {itemsCount} {itemsCount === 1 ? 'item' : 'items'}
              </p>
            </div>
            <div className="flex items-center gap-4">
              <OrderBadge status={status} />
              <span className="price-sm">{formatBDT(totalPayable)}</span>
            </div>
          </li>
        ))}
      </ul>
      {!latest && meta && <Pagination meta={meta} onChange={setPage} />}
    </div>
  );
}

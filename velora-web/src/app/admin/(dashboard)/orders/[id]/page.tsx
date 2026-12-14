'use client';

import { use } from 'react';
import { ErrorMessage } from '@/components/admin/common';
import { OrderDetails } from '@/components/admin/order-details';
import { useQuery } from '@/hooks/use-api';
import type { AdminOrder } from '@/types/order';

export default function OrderPage({ params }: PageProps<'/admin/orders/[id]'>) {
  const { id } = use(params);
  const { data, error, loading, reload } = useQuery<AdminOrder>(
    `/admin/orders/${encodeURIComponent(id)}`,
  );
  return (
    <>
      {error && !loading && <ErrorMessage error={error} onRetry={reload} />}
      {!data && loading && <p className="text-sm text-ink-soft">Loading…</p>}
      {data && <OrderDetails order={data} onChanged={reload} />}
    </>
  );
}

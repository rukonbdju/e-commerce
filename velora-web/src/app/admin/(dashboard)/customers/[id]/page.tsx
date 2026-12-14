'use client';

import Link from 'next/link';
import { use } from 'react';
import { Card, ErrorMessage, PageHeader, Table } from '@/components/admin/common';
import { Badge } from '@/components/ui/badge';
import { OrderBadge } from '@/components/ui/order-badge';
import { useQuery } from '@/hooks/use-api';
import { formatBDT, formatDate, formatDateTime } from '@/lib/formatters';
import type { CustomerDetails } from '@/types/commerce';

export default function CustomerPage({ params }: PageProps<'/admin/customers/[id]'>) {
  const { id } = use(params);
  const { data, error, loading, reload } = useQuery<CustomerDetails>(
    `/admin/customers/${encodeURIComponent(id)}`,
  );
  return (
    <>
      <Link
        href="/admin/customers"
        className="inline-flex min-h-11 items-center text-sm underline underline-offset-4"
      >
        ← Customers
      </Link>
      {error && !loading && <ErrorMessage error={error} onRetry={reload} />}
      {!data && loading && <p className="text-sm text-ink-soft">Loading…</p>}
      {data && <Details customer={data} />}
    </>
  );
}

function Details({ customer }: { customer: CustomerDetails }) {
  const { fullName, email, phone, createdAt, isBlacklisted, orders } = customer;
  return (
    <>
      <PageHeader title={fullName} />
      <div className="space-y-4">
        <Card aria-label="Contact" className="space-y-1 text-sm">
          <p>{email}</p>
          {phone && (
            <p className="flex flex-wrap items-center gap-2">
              <a href={`tel:${phone}`} className="underline underline-offset-4">
                {phone}
              </a>
              {isBlacklisted && <Badge tone="danger">Blacklisted</Badge>}
            </p>
          )}
          <p className="text-ink-soft">
            Customer since {formatDate(createdAt)} · {customer.ordersCount} orders,{' '}
            {customer.deliveredCount} delivered, {customer.failedCount} failed
          </p>
        </Card>
        <h2 className="font-semibold">Orders</h2>
        {orders.length === 0 ? (
          <p className="text-sm text-ink-soft">No orders yet.</p>
        ) : (
          <Table label="Orders" head={['Order', 'Placed', 'Total', 'Status']}>
            {orders.map((order) => (
              <tr key={order.id}>
                <td className="whitespace-nowrap">
                  <Link
                    href={`/admin/orders/${order.id}`}
                    className="inline-flex min-h-11 items-center font-medium underline-offset-4 hover:underline md:min-h-9"
                  >
                    {order.orderNumber}
                  </Link>
                </td>
                <td className="whitespace-nowrap">{formatDateTime(order.createdAt)}</td>
                <td className="tabular-nums">{formatBDT(order.totalPayable)}</td>
                <td className="whitespace-nowrap">
                  <OrderBadge status={order.status} />
                </td>
              </tr>
            ))}
          </Table>
        )}
      </div>
    </>
  );
}

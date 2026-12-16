'use client';

import Link from 'next/link';
import { ListState, PageHeader, Table } from '@/components/admin/common';
import { SearchBox } from '@/components/admin/search-box';
import { Badge } from '@/components/ui/badge';
import { SelectField, TextField } from '@/components/ui/field';
import { OrderBadge } from '@/components/ui/order-badge';
import { Pagination } from '@/components/ui/pagination';
import { Tabs } from '@/components/ui/tabs';
import { useQuery } from '@/hooks/use-api';
import { useUrlFilters } from '@/hooks/use-url-filters';
import { formatBDT, formatDateTime } from '@/lib/formatters';
import type { OrderListItem } from '@/types/order';

/** The `status` filter of each tab. */
const TABS = [
  ['', 'All'],
  ['PENDING', 'Pending'],
  ['CONFIRMED', 'Confirmed'],
  ['PROCESSING', 'Processing'],
  ['SHIPPED', 'Shipped'],
  ['DELIVERED', 'Delivered'],
  ['CANCELLED,RETURNED,FAILED_DELIVERY', 'Cancelled / Returned / Failed'],
] as const;

export default function OrdersPage() {
  const filters = useUrlFilters();
  return (
    <>
      <PageHeader title="Orders" description="Confirm, ship and close Cash on Delivery orders." />
      <Tabs<string>
        label="Order status"
        active={filters.get('status')}
        onChange={(status) => filters.set({ status })}
        tabs={TABS.map(([id, label]) => ({ id, label, content: <OrderList status={id} /> }))}
      />
    </>
  );
}

function OrderList({ status }: { status: string }) {
  const filters = useUrlFilters();
  const q = filters.get('q');
  const from = filters.get('from');
  const to = filters.get('to');
  const cashCollected = filters.get('cashCollected');
  const list = useQuery<OrderListItem[]>('/admin/orders', {
    status,
    q,
    from,
    to,
    cashCollected,
    page: filters.page,
  });

  return (
    <>
      <div className="rounded-lg border border-line bg-surface p-4 shadow-xs mb-4 grid items-end grid-cols-2 gap-3 *:first:col-span-2 *:last:col-span-2 lg:grid-cols-[2fr_1fr_1fr_1fr] lg:*:first:col-span-1 lg:*:last:col-span-1">
        <SearchBox
          key={q}
          label="Search by order number or phone"
          value={q}
          onSearch={(value) => filters.set({ q: value })}
        />
        <TextField
          label="From"
          type="date"
          value={from}
          max={to}
          onChange={({ target }) => filters.set({ from: target.value })}
        />
        <TextField
          label="To"
          type="date"
          value={to}
          min={from}
          onChange={({ target }) => filters.set({ to: target.value })}
        />
        <SelectField
          label="Cash"
          value={cashCollected}
          options={[
            { value: '', label: 'All' },
            { value: 'true', label: 'Collected' },
            { value: 'false', label: 'Not collected' },
          ]}
          onChange={({ target }) => filters.set({ cashCollected: target.value })}
        />
      </div>
      <ListState list={list} empty="No orders found.">
        <Table
          label="Orders"
          hideOnPhones="max-md:[&_:is(td,th):nth-child(3)]:hidden max-md:[&_:is(td,th):nth-child(5)]:hidden max-md:[&_:is(td,th):nth-child(6)]:hidden max-md:[&_:is(td,th):nth-child(8)]:hidden"
          head={['Order', 'Status', 'Placed', 'Customer', 'Area', 'Items', 'Total', 'Cash']}
        >
          {list.data?.map(({ id, address, ...order }) => (
            <tr key={id}>
              <td className="whitespace-nowrap">
                <Link
                  href={`/admin/orders/${id}`}
                  className="inline-flex min-h-11 items-center font-medium underline-offset-4 hover:underline md:min-h-9"
                >
                  {order.orderNumber}
                </Link>
              </td>
              <td className="whitespace-nowrap">
                <OrderBadge status={order.status} />
              </td>
              <td className="whitespace-nowrap">{formatDateTime(order.createdAt)}</td>
              <td className="min-w-36">
                {address.recipientName}
                <span className="block text-xs text-ink-soft">{address.phone}</span>
              </td>
              <td className="min-w-32">
                {address.area}, {address.district}
              </td>
              <td className="tabular-nums">{order.itemsCount}</td>
              <td className="tabular-nums">{formatBDT(order.totalPayable)}</td>
              <td className="whitespace-nowrap">
                {order.isCashCollected ? (
                  <Badge tone="success">{formatBDT(order.cashCollectedAmount ?? 0)}</Badge>
                ) : (
                  order.status === 'DELIVERED' && <Badge tone="warning">Not collected</Badge>
                )}
              </td>
            </tr>
          ))}
        </Table>
      </ListState>
      {list.meta && <Pagination meta={list.meta} onChange={(page) => filters.set({ page })} />}
    </>
  );
}

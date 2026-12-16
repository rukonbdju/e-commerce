'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ErrorMessage, ListState, PageHeader, Table } from '@/components/admin/common';
import { BlacklistModal } from '@/components/admin/phone-blacklist';
import { SearchBox } from '@/components/admin/search-box';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Pagination } from '@/components/ui/pagination';
import { Tabs } from '@/components/ui/tabs';
import { useAction, useQuery } from '@/hooks/use-api';
import { useUrlFilters } from '@/hooks/use-url-filters';
import { api } from '@/lib/api-client';
import { formatDate } from '@/lib/formatters';
import type { BlacklistEntry, Customer } from '@/types/commerce';
import { confirmAction } from '@/store/confirm';

export default function CustomersPage() {
  const filters = useUrlFilters();
  return (
    <>
      <PageHeader
        title="Customers"
        description="People with an account, and phone numbers that may not order."
      />
      <Tabs<string>
        label="Customers"
        active={filters.get('tab')}
        onChange={(tab) => filters.reset({ tab })}
        tabs={[
          { id: '', label: 'Registered customers', content: <CustomerList /> },
          { id: 'blacklist', label: 'Phone blacklist', content: <Blacklist /> },
        ]}
      />
    </>
  );
}

function CustomerList() {
  const filters = useUrlFilters();
  const q = filters.get('q');
  const list = useQuery<Customer[]>('/admin/customers', { q, page: filters.page });
  return (
    <>
      <div className="rounded-lg border border-line bg-surface p-4 shadow-xs mb-4">
        <SearchBox
          key={q}
          label="Search by name, email or phone"
          value={q}
          onSearch={(value) => filters.set({ q: value })}
        />
        <p className="mt-2 text-xs text-ink-soft">
          To see the orders of a guest, search for the phone in{' '}
          <Link href="/admin/orders" className="underline underline-offset-4">
            Orders
          </Link>
          .
        </p>
      </div>
      <ListState list={list} empty="No customers found.">
        <Table
          label="Customers"
          head={['Name', 'Contact', 'Joined', 'Orders', 'Delivered', 'Failed delivery']}
        >
          {list.data?.map((customer) => (
            <tr key={customer.id}>
              <td className="min-w-40">
                <Link
                  href={`/admin/customers/${customer.id}`}
                  className="inline-flex min-h-11 items-center font-medium underline-offset-4 hover:underline md:min-h-9"
                >
                  {customer.fullName}
                </Link>
              </td>
              <td>
                {customer.email}
                <span className="flex items-center gap-2 text-xs text-ink-soft">
                  {customer.phone}
                  {customer.isBlacklisted && <Badge tone="danger">Blacklisted</Badge>}
                </span>
              </td>
              <td className="whitespace-nowrap">{formatDate(customer.createdAt)}</td>
              <td className="tabular-nums">{customer.ordersCount}</td>
              <td className="tabular-nums">{customer.deliveredCount}</td>
              <td className="tabular-nums">{customer.failedCount}</td>
            </tr>
          ))}
        </Table>
      </ListState>
      {list.meta && <Pagination meta={list.meta} onChange={(page) => filters.set({ page })} />}
    </>
  );
}

function Blacklist() {
  const filters = useUrlFilters();
  const q = filters.get('q');
  const list = useQuery<BlacklistEntry[]>('/admin/blacklist', { q, page: filters.page });
  const { busy, error, run } = useAction();
  const [adding, setAdding] = useState(false);

  async function remove({ id, phone }: BlacklistEntry) {
    if (
      !(await confirmAction({
        title: `Let ${phone} order again?`,
        text: 'The number comes off the blacklist.',
        action: 'Remove',
      }))
    )
      return;
    await run(() => api.delete(`/admin/blacklist/${id}`));
    list.reload();
  }

  return (
    <>
      <div className="rounded-lg border border-line bg-surface p-4 shadow-xs mb-4 flex flex-wrap items-end justify-between gap-3">
        <SearchBox
          key={q}
          label="Search by phone or reason"
          value={q}
          onSearch={(value) => filters.set({ q: value })}
        />
        <Button onClick={() => setAdding(true)}>Blacklist a phone</Button>
      </div>
      <ErrorMessage error={error} />
      <ListState list={list} empty="No blacklisted phones.">
        <Table
          label="Phone blacklist"
          head={[
            'Phone',
            'Reason',
            'Added',
            <span key="x" className="sr-only">
              Actions
            </span>,
          ]}
        >
          {list.data?.map((entry) => (
            <tr key={entry.id}>
              <td className="whitespace-nowrap">
                <Link
                  href={`/admin/orders?q=${entry.phone}`}
                  aria-label={`Orders of ${entry.phone}`}
                  className="inline-flex min-h-11 items-center underline-offset-4 hover:underline md:min-h-9"
                >
                  {entry.phone}
                </Link>
              </td>
              <td className="min-w-48 wrap-anywhere">{entry.reason}</td>
              <td className="whitespace-nowrap">{formatDate(entry.createdAt)}</td>
              <td className="text-right">
                <Button
                  variant="link"
                  disabled={busy}
                  aria-label={`Remove ${entry.phone}`}
                  onClick={() => void remove(entry)}
                >
                  Remove
                </Button>
              </td>
            </tr>
          ))}
        </Table>
      </ListState>
      {list.meta && <Pagination meta={list.meta} onChange={(page) => filters.set({ page })} />}
      {adding && (
        <BlacklistModal
          onClose={() => setAdding(false)}
          onSaved={() => {
            setAdding(false);
            list.reload();
          }}
        />
      )}
    </>
  );
}

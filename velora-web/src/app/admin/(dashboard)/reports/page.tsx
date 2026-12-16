'use client';

import type { ReactNode } from 'react';
import { ErrorMessage, PageHeader, StatCard, Table, Loading } from '@/components/admin/common';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/field';
import { OrderBadge } from '@/components/ui/order-badge';
import { useAction, useQuery } from '@/hooks/use-api';
import { useUrlFilters } from '@/hooks/use-url-filters';
import { download } from '@/lib/api-client';
import { dhakaDay, formatBDT } from '@/lib/formatters';
import { saveFile } from '@/lib/save-file';
import { ORDER_STATUSES } from '@/types/order';
import type { SalesReport } from '@/types/reports';

export default function ReportsPage() {
  const filters = useUrlFilters();
  // The last 30 days unless the address says otherwise.
  const range = { from: filters.get('from') || dhakaDay(29), to: filters.get('to') || dhakaDay() };
  const { data, error, loading, reload } = useQuery<SalesReport>('/admin/reports/sales', range);
  const { busy, error: exportError, run } = useAction();

  const exportCsv = () =>
    run(async () => {
      const file = await download('/admin/reports/export', range);
      saveFile(file, `orders_${range.from}_${range.to}.csv`);
    });

  return (
    <>
      <PageHeader title="Reports" description="Sales, deliveries and cash over a period.">
        <Button loading={busy} onClick={() => void exportCsv()}>
          Export CSV
        </Button>
      </PageHeader>
      <ErrorMessage error={exportError} />
      <div className="rounded-lg border border-line bg-surface p-4 shadow-xs grid max-w-md grid-cols-2 gap-3">
        <TextField
          label="From"
          type="date"
          value={range.from}
          max={range.to}
          onChange={({ target }) => filters.set({ from: target.value })}
        />
        <TextField
          label="To"
          type="date"
          value={range.to}
          min={range.from}
          onChange={({ target }) => filters.set({ to: target.value })}
        />
      </div>
      <p className="mt-2 mb-5 text-sm text-ink-soft">
        Covers orders placed on these days, with their status and cash as of now.
      </p>
      <div aria-busy={loading}>
        {error && !loading && <ErrorMessage error={error} onRetry={reload} />}
        {!data && loading && <Loading />}
        {data && (
          <div className={loading ? 'opacity-60' : ''}>
            <Report report={data} />
          </div>
        )}
      </div>
    </>
  );
}

function Report({ report }: { report: SalesReport }) {
  const { ordersCount, statusCounts } = report;
  const share = (count: number) =>
    `${ordersCount === 0 ? 0 : Math.round((count / ordersCount) * 1000) / 10}%`;
  const { CANCELLED, RETURNED, FAILED_DELIVERY } = statusCounts;
  const lost = CANCELLED + RETURNED + FAILED_DELIVERY;
  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Orders" icon="receipt" value={ordersCount} />
        <StatCard
          label="Delivered"
          icon="truck"
          tone="success"
          value={share(statusCounts.DELIVERED)}
          note={`${statusCounts.DELIVERED} orders`}
        />
        <StatCard
          label="Cancelled, returned or failed"
          icon="return"
          tone={lost > 0 ? 'danger' : 'neutral'}
          value={share(lost)}
          note={`${lost} orders`}
        />
        <StatCard
          label="Gross revenue"
          icon="chart"
          value={formatBDT(report.grossRevenue)}
          note="Every order placed, with delivery"
        />
        <StatCard
          label="Net revenue"
          icon="chart"
          value={formatBDT(report.netRevenue)}
          note={`Without cancelled, returned and failed orders. Includes ${formatBDT(report.deliveryCharges)} for delivery`}
        />
        <StatCard
          label="COD collected"
          icon="cash"
          tone="success"
          value={formatBDT(report.cashCollected)}
        />
        <StatCard
          label="COD receivable"
          icon="cash"
          tone="warning"
          value={formatBDT(report.cashReceivable)}
          note="Shipped or delivered, not collected yet"
        />
        <StatCard
          label="Collected on returned orders"
          icon="cash"
          value={formatBDT(report.cashOnReturned)}
          note="Not part of COD collected"
        />
      </div>

      {ordersCount === 0 ? (
        <p className="py-10 text-center text-sm text-ink-soft">
          No orders were placed on these days.
        </p>
      ) : (
        <>
          <Section title="Orders by status">
            <Table label="Orders by status" head={['Status', 'Orders', 'Share']}>
              {ORDER_STATUSES.map((status) => (
                <tr key={status}>
                  <td>
                    <OrderBadge status={status} />
                  </td>
                  <td className="tabular-nums">{statusCounts[status]}</td>
                  <td className="w-1/2 tabular-nums">
                    <span className="flex items-center gap-3">
                      <span aria-hidden className="h-2 grow overflow-hidden rounded-full bg-subtle">
                        <span
                          className="block h-full rounded-full bg-ink"
                          style={{ width: share(statusCounts[status]) }}
                        />
                      </span>
                      <span className="w-12 text-right">{share(statusCounts[status])}</span>
                    </span>
                  </td>
                </tr>
              ))}
            </Table>
          </Section>
          <div className="grid items-start gap-6 xl:grid-cols-2">
            <TopSellers
              title="Top products"
              rows={report.topProducts.map((product) => ({
                key: product.productId ?? product.name,
                ...product,
              }))}
            />
            <TopSellers
              title="Top categories"
              rows={report.topCategories.map(({ categoryId, name, parentName, ...category }) => ({
                key: categoryId,
                name: parentName ? `${parentName} › ${name}` : name,
                ...category,
              }))}
            />
          </div>
        </>
      )}
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-3 font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function TopSellers({
  title,
  rows,
}: {
  title: string;
  rows: { key: string | number; name: string; quantity: number; sales: number }[];
}) {
  return (
    <Section title={title}>
      {rows.length === 0 ? (
        <p className="text-sm text-ink-soft">Nothing sold on these days.</p>
      ) : (
        <>
          <Table label={title} head={['Name', 'Sold', 'Sales']}>
            {rows.map(({ key, name, quantity, sales }) => (
              <tr key={key}>
                <td className="w-full min-w-36">{name}</td>
                <td className="tabular-nums">{quantity}</td>
                <td className="tabular-nums">{formatBDT(sales)}</td>
              </tr>
            ))}
          </Table>
          <p className="mt-1 text-xs text-ink-soft">Before coupons and delivery.</p>
        </>
      )}
    </Section>
  );
}

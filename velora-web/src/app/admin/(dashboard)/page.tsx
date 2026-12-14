'use client';

import Link from 'next/link';
import {
  Card,
  ErrorMessage,
  ListState,
  PageHeader,
  StatCard,
  Table,
} from '@/components/admin/common';
import { Button } from '@/components/ui/button';
import { useAction, useQuery } from '@/hooks/use-api';
import { api } from '@/lib/api-client';
import { formatBDT, formatDate, formatDateTime } from '@/lib/formatters';
import { showToast } from '@/store/toast';
import type { OrderListItem } from '@/types/order';
import type { Overview } from '@/types/reports';

export default function DashboardPage() {
  const overview = useQuery<Overview>('/admin/dashboard/overview');
  const pending = useQuery<OrderListItem[]>('/admin/orders', { status: 'PENDING', limit: 5 });
  const { data, error, loading } = overview;
  const reload = () => {
    overview.reload();
    pending.reload();
  };
  return (
    <>
      <PageHeader title="Dashboard" />
      <div className="space-y-6">
        {error && !loading && <ErrorMessage error={error} onRetry={overview.reload} />}
        {!data && loading && <p className="text-sm text-ink-soft">Loading…</p>}
        {data && <Figures overview={data} />}
        <div className="grid items-start gap-6 xl:grid-cols-[2fr_1fr]">
          <section aria-labelledby="pending-title">
            <div className="mb-2 flex items-center justify-between gap-3">
              <h2 id="pending-title" className="font-semibold">
                Waiting for confirmation
              </h2>
              <Link
                href="/admin/orders?status=PENDING"
                className="inline-flex min-h-11 items-center text-sm underline underline-offset-4 md:min-h-9"
              >
                All pending orders
              </Link>
            </div>
            <ListState list={pending} empty="No orders are waiting.">
              <Table
                label="Pending orders"
                head={['Order', 'Placed', 'Customer', 'Total', 'Action']}
              >
                {pending.data?.map((order) => (
                  <PendingRow key={order.id} order={order} onChanged={reload} />
                ))}
              </Table>
            </ListState>
          </section>
          {data && <OrderVolume days={data.days} />}
        </div>
      </div>
    </>
  );
}

function Figures({ overview }: { overview: Overview }) {
  const today = overview.days.at(-1)!.day;
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard
        label="Today's orders"
        value={overview.todayOrders}
        href={`/admin/orders?from=${today}&to=${today}`}
      />
      <StatCard
        label="Pending confirmations"
        value={overview.pendingOrders}
        href="/admin/orders?status=PENDING"
      />
      <StatCard
        label="COD collected today"
        value={formatBDT(overview.cashCollectedToday)}
        note={`${formatBDT(overview.cashReceivable)} still to collect on shipped and delivered orders`}
      />
      <StatCard
        label="Low-stock variants"
        value={overview.lowStockVariants}
        note={`${overview.productsCount} products in total`}
        href="/admin/inventory?lowStockOnly=true"
      />
    </div>
  );
}

function PendingRow({ order, onChanged }: { order: OrderListItem; onChanged: () => void }) {
  const { busy, run } = useAction();
  const { id, orderNumber, address } = order;

  async function confirm() {
    const failure = await run(() =>
      api.patch(`/admin/orders/${id}/status`, { status: 'CONFIRMED' }),
    );
    if (failure) showToast(failure.message, 'error');
    else showToast(`Order ${orderNumber} confirmed.`);
    // Also after a failure: the order may have moved on.
    onChanged();
  }

  return (
    <tr>
      <td className="whitespace-nowrap">
        <Link
          href={`/admin/orders/${id}`}
          className="inline-flex min-h-11 items-center font-medium underline-offset-4 hover:underline md:min-h-9"
        >
          {orderNumber}
        </Link>
      </td>
      <td className="whitespace-nowrap">{formatDateTime(order.createdAt)}</td>
      <td className="min-w-36">
        {address.recipientName}
        <a href={`tel:${address.phone}`} className="block text-xs text-ink-soft underline">
          {address.phone}
        </a>
      </td>
      <td className="tabular-nums">{formatBDT(order.totalPayable)}</td>
      <td>
        <Button
          variant="secondary"
          loading={busy}
          aria-label={`Confirm order ${orderNumber}`}
          onClick={() => void confirm()}
        >
          Confirm
        </Button>
      </td>
    </tr>
  );
}

/** A bar per day, each with its number. */
function OrderVolume({ days }: { days: Overview['days'] }) {
  const most = Math.max(1, ...days.map(({ orders }) => orders));
  return (
    <Card aria-labelledby="volume-title">
      <h2 id="volume-title" className="mb-3 font-semibold">
        Orders in the last 7 days
      </h2>
      <table aria-labelledby="volume-title" className="w-full text-sm">
        <tbody>
          {days.map(({ day, orders }) => (
            <tr key={day}>
              <th scope="row" className="py-1 pr-3 text-left font-normal whitespace-nowrap">
                {formatDate(`${day}T00:00:00+06:00`)}
              </th>
              <td className="w-full py-1">
                <span className="flex items-center gap-2 tabular-nums">
                  <span
                    aria-hidden
                    className="h-4 rounded-r bg-ink"
                    // The rest of the row is for the number.
                    style={{ width: `${(orders / most) * 80}%` }}
                  />
                  {orders}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

import { OrderBadge } from '@/components/ui/order-badge';
import { formatDate } from '@/lib/formatters';
import type { OrderStatus, TrackedOrder } from '@/types/order';
import { orderItemLine, OrderLines, OrderTotals } from './order-lines';
import { OrderProgress } from './order-progress';

const UNDERWAY: readonly OrderStatus[] = ['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED'];

/** The status, courier, items and totals of an order, for tracking and the account. */
export function OrderSummary({ order }: { order: TrackedOrder }) {
  const { orderNumber, status, courierName, trackingCode, estimatedDays } = order;
  const isUnderway = UNDERWAY.includes(status);
  return (
    <div className="space-y-6">
      <section
        aria-labelledby="progress-heading"
        className="space-y-5 rounded border border-line bg-surface p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="progress-heading" className="heading-sm">
              {orderNumber}
            </h2>
            <p className="body-sm text-ink-soft">Placed on {formatDate(order.createdAt)}</p>
          </div>
          <OrderBadge status={status} />
        </div>
        <OrderProgress status={status} timeline={order.timeline} />
        {(courierName || trackingCode) && (
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 border-t border-line pt-4 body-base">
            {courierName && (
              <>
                <dt className="text-ink-soft">Courier</dt>
                <dd>{courierName}</dd>
              </>
            )}
            {trackingCode && (
              <>
                <dt className="text-ink-soft">Tracking code</dt>
                <dd className="break-all select-all">{trackingCode}</dd>
              </>
            )}
          </dl>
        )}
        {estimatedDays && isUnderway && (
          <p className="body-base">
            Estimated delivery: <strong className="font-medium">{estimatedDays}</strong>
          </p>
        )}
      </section>
      <section
        aria-labelledby="items-heading"
        className="rounded border border-line bg-surface p-5"
      >
        <h2 id="items-heading" className="heading-sm">
          Items
        </h2>
        <OrderLines items={order.items.map(orderItemLine)} />
        <OrderTotals order={order} isPayable={isUnderway} />
      </section>
    </div>
  );
}

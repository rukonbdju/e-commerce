'use client';

import Image from 'next/image';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { OrderBadge } from '@/components/ui/order-badge';
import { formatBDT, formatDateTime, formatEnum } from '@/lib/formatters';
import { imagekitLoader } from '@/lib/imagekit';
import type { AdminOrder, OrderStatusChange } from '@/types/order';
import { Card, PageHeader } from './common';
import { OrderCash } from './order-cash';
import { OrderInvoice } from './order-invoice';
import { OrderStatusForm } from './order-status-form';
import { PhoneBlacklist } from './phone-blacklist';

export function OrderDetails({ order, onChanged }: { order: AdminOrder; onChanged: () => void }) {
  return (
    <>
      <div className="print:hidden">
        <Link
          href="/admin/orders"
          className="inline-flex min-h-11 items-center text-sm underline underline-offset-4"
        >
          ← Orders
        </Link>
        <PageHeader title={order.orderNumber}>
          <OrderBadge status={order.status} />
          <Button variant="secondary" onClick={() => window.print()}>
            Print invoice
          </Button>
        </PageHeader>
        <div className="grid items-start gap-4 lg:grid-cols-[2fr_1fr]">
          <div className="space-y-4">
            <Items order={order} />
            <Delivery order={order} onChanged={onChanged} />
          </div>
          <div className="space-y-4">
            <OrderStatusForm order={order} onChanged={onChanged} />
            <OrderCash order={order} onChanged={onChanged} />
            <Timeline history={order.history} />
          </div>
        </div>
      </div>
      <OrderInvoice order={order} />
    </>
  );
}

function Items({ order }: { order: AdminOrder }) {
  const { couponCodeSnapshot: coupon, discountAmount, deliveryCharge } = order;
  return (
    <Card aria-label="Items">
      <h2 className="mb-2 font-semibold">Items</h2>
      <ul className="divide-y divide-line">
        {order.items.map((item) => (
          <li key={item.id} className="flex gap-3 py-3 text-sm">
            {item.imageUrlSnapshot ? (
              <Image
                loader={imagekitLoader}
                src={item.imageUrlSnapshot}
                alt=""
                width={48}
                height={60}
                className="h-15 w-12 shrink-0 rounded bg-subtle object-cover"
              />
            ) : (
              <div className="h-15 w-12 shrink-0 rounded bg-subtle" />
            )}
            <div className="min-w-0 flex-1">
              <p className="font-medium">{item.productNameSnapshot}</p>
              <p className="text-ink-soft">
                {item.sizeSnapshot} · {item.colorSnapshot} · SKU: {item.skuSnapshot}
              </p>
              <p className="text-ink-soft">
                {item.quantity} × {formatBDT(item.unitPrice)}
              </p>
            </div>
            <p className="tabular-nums">{formatBDT(item.lineTotal)}</p>
          </li>
        ))}
      </ul>
      <dl className="space-y-1 border-t border-line pt-3 text-sm">
        <Line label="Subtotal" value={formatBDT(order.subtotal)} />
        {discountAmount > 0 && (
          <Line
            label={coupon ? `Discount (${coupon})` : 'Discount'}
            value={`-${formatBDT(discountAmount)}`}
          />
        )}
        <Line label="Delivery" value={deliveryCharge > 0 ? formatBDT(deliveryCharge) : 'Free'} />
        <div className="text-base font-semibold">
          <Line label="Total (VAT included)" value={formatBDT(order.totalPayable)} />
        </div>
      </dl>
    </Card>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}

function Delivery({ order, onChanged }: { order: AdminOrder; onChanged: () => void }) {
  const { address, user, deliveryZone } = order;
  const email = order.guestEmail ?? user?.email;
  return (
    <Card aria-label="Customer and delivery" className="space-y-2 text-sm">
      <h2 className="text-base font-semibold">Customer and delivery</h2>
      <p>
        {address.recipientName} ·{' '}
        <a href={`tel:${address.phone}`} className="underline underline-offset-4">
          {address.phone}
        </a>
        {email && ` · ${email}`}
      </p>
      <p>
        {address.streetAddress}, {address.area}, {address.district}
        {address.postalCode && ` ${address.postalCode}`}, {address.division}
      </p>
      {deliveryZone && (
        <p className="text-ink-soft">
          Zone: {deliveryZone.name}
          {deliveryZone.estimatedDays && ` (${deliveryZone.estimatedDays})`}
        </p>
      )}
      <p className="text-ink-soft">
        {user ? `Ordered with the account of ${user.fullName}` : 'Ordered as a guest'}
      </p>
      {order.customerNote && (
        <p className="rounded bg-subtle p-3 whitespace-pre-line">
          <span className="font-medium">Customer’s note:</span> {order.customerNote}
        </p>
      )}
      <PhoneBlacklist phone={address.phone} entry={order.blacklistedPhone} onChanged={onChanged} />
    </Card>
  );
}

function who({ changedByUser, fromStatus }: OrderStatusChange): string {
  if (!changedByUser) return fromStatus ? 'Deleted user' : 'Guest';
  return `${changedByUser.fullName}${changedByUser.role === 'CUSTOMER' ? ' (customer)' : ''}`;
}

function Timeline({ history }: { history: OrderStatusChange[] }) {
  return (
    <Card aria-label="Status history">
      <h2 className="mb-3 font-semibold">Status history</h2>
      <ol className="space-y-3 text-sm">
        {history.map((change) => (
          <li key={change.id} className="border-l-2 border-line pl-3">
            <Badge>{change.fromStatus ? formatEnum(change.toStatus) : 'Order placed'}</Badge>
            <p className="mt-1 text-xs text-ink-soft">
              {formatDateTime(change.createdAt)} · {who(change)}
            </p>
            {change.note && <p className="mt-1 whitespace-pre-line">{change.note}</p>}
          </li>
        ))}
      </ol>
    </Card>
  );
}

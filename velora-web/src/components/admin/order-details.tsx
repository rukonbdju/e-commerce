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
import { Icon } from '@/components/ui/icons';
import { OrderProgress } from '@/components/storefront/order-progress';

export function OrderDetails({ order, onChanged }: { order: AdminOrder; onChanged: () => void }) {
  const timeline = order.history.map(({ toStatus, createdAt }) => ({
    status: toStatus,
    createdAt,
  }));
  return (
    <>
      <div className="print:hidden">
        <Link
          href="/admin/orders"
          className="mb-1 inline-flex min-h-11 items-center gap-1.5 text-sm text-ink-soft hover:text-ink md:min-h-9"
        >
          <Icon name="chevron" className="size-4 rotate-90" />
          Orders
        </Link>
        <PageHeader
          title={order.orderNumber}
          description={`Placed on ${formatDateTime(order.createdAt)}`}
        >
          <OrderBadge status={order.status} />
          <Button variant="secondary" onClick={() => window.print()}>
            Print invoice
          </Button>
        </PageHeader>
        <Card aria-label="Progress" className="mb-4">
          <OrderProgress status={order.status} timeline={timeline} />
        </Card>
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
    <Card aria-label="Customer and delivery" className="space-y-3 text-sm">
      <h2 className="text-base font-semibold">Customer and delivery</h2>
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Icon name="user" className="size-4 text-ink-soft" />
        <span className="font-medium">{address.recipientName}</span>
        <a href={`tel:${address.phone}`} className="underline underline-offset-4">
          {address.phone}
        </a>
        {email && <span className="text-ink-soft">{email}</span>}
      </p>
      <p className="flex items-start gap-3">
        <Icon name="pin" className="mt-0.5 size-4 text-ink-soft" />
        <span>
          {address.streetAddress}, {address.area}, {address.district}
          {address.postalCode && ` ${address.postalCode}`}, {address.division}
        </span>
      </p>
      {deliveryZone && (
        <p className="flex items-start gap-3 text-ink-soft">
          <Icon name="truck" className="mt-0.5 size-4" />
          <span>
            Zone: {deliveryZone.name}
            {deliveryZone.estimatedDays && ` (${deliveryZone.estimatedDays})`}
          </span>
        </p>
      )}
      <p className="text-ink-soft">
        {user ? `Ordered with the account of ${user.fullName}` : 'Ordered as a guest'}
      </p>
      {order.customerNote && (
        <p className="rounded-sm border border-gold/40 bg-gold/10 p-3 whitespace-pre-line">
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
          <li
            key={change.id}
            className="relative border-l border-line pb-1 pl-5 before:absolute before:top-1.5 before:-left-[0.3125rem] before:size-2.5 before:rounded-full before:bg-ink-muted first:before:bg-gold-dark"
          >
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

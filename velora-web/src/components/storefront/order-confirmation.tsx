'use client';

import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Button, buttonClass } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Icon } from '@/components/ui/icons';
import { Skeleton } from '@/components/ui/skeleton';
import { useCheckoutAttempt } from '@/lib/checkout';
import { formatBDT } from '@/lib/formatters';
import { showToast } from '@/store/toast';
import { CreateAccount } from './create-account';
import { deliveryPrice, OrderLines, TotalRow } from './order-lines';

async function copy(orderNumber: string) {
  try {
    await navigator.clipboard.writeText(orderNumber);
    showToast('Order number copied');
  } catch {
    showToast('Could not copy. Please select the number instead.', 'error');
  }
}

/** Shows the receipt that checkout left in this tab. */
export function OrderConfirmation({ orderNumber }: { orderNumber: string }) {
  const attempt = useCheckoutAttempt();
  if (attempt === undefined) return <Skeleton className="h-96" />;

  const order = attempt?.order;
  if (!attempt || order?.orderNumber !== orderNumber) {
    return (
      <EmptyState
        icon="truck"
        title="We can't show this order here"
        action={
          <Link href="/track-order" className={buttonClass({ size: 'md' })}>
            Track order
          </Link>
        }
      >
        Order details are shown only in the browser tab that placed the order. You can look yours up
        with its number and your phone number.
      </EmptyState>
    );
  }

  const { request, items, estimatedDays } = attempt;
  return (
    <div className="space-y-6">
      <div className="text-center">
        <span className="mx-auto grid size-14 place-items-center rounded-full border border-success text-success">
          <Icon name="check" className="size-7" />
        </span>
        <h1 className="mt-4 heading-lg">Thank you for your order</h1>
        <p className="mt-2 body-base text-ink-soft">
          We have received it. Please keep your order number to track it.
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-x-2">
          <p className="price-lg select-all">{orderNumber}</p>
          <Button
            variant="link"
            size="md"
            aria-label="Copy order number"
            onClick={() => void copy(orderNumber)}
          >
            Copy
          </Button>
        </div>
      </div>

      <section aria-labelledby="receipt-heading" className="border border-line bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="receipt-heading" className="heading-sm">
            Your order
          </h2>
          <Badge tone="neutral">Cash payable on delivery</Badge>
        </div>
        <OrderLines items={items} />
        <dl className="space-y-2 border-t border-line pt-4 body-base">
          <TotalRow label="Subtotal">{formatBDT(order.subtotal)}</TotalRow>
          {order.discountAmount > 0 && (
            <TotalRow label="Discount">-{formatBDT(order.discountAmount)}</TotalRow>
          )}
          <TotalRow label="Delivery">{deliveryPrice(order.deliveryCharge)}</TotalRow>
          <div className="flex items-baseline justify-between gap-4 border-t border-line pt-3">
            <dt className="font-medium">Total payable in cash</dt>
            <dd className="price-lg">{formatBDT(order.totalPayable)}</dd>
          </div>
        </dl>
        <p className="mt-1 text-xs text-ink-soft">VAT included.</p>
      </section>

      <section aria-labelledby="address-heading" className="border border-line bg-surface p-5">
        <h2 id="address-heading" className="heading-sm">
          Delivery
        </h2>
        <address className="mt-2 body-base text-ink-soft not-italic">
          {request.recipientName}, {request.phone}
          <br />
          {request.streetAddress}
          <br />
          {request.area}, {request.district}
          {request.postalCode && ` ${request.postalCode}`}
        </address>
        {estimatedDays && (
          <p className="mt-2 body-base">
            Estimated delivery: <strong className="font-medium">{estimatedDays}</strong>
          </p>
        )}
      </section>

      <CreateAccount attempt={attempt} />

      <div className="flex flex-wrap justify-center gap-3">
        <Link href="/track-order" className={buttonClass({ size: 'md' })}>
          Track order
        </Link>
        <Link href="/" className={buttonClass({ variant: 'secondary', size: 'md' })}>
          Continue shopping
        </Link>
      </div>
    </div>
  );
}

'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useAction } from '@/hooks/use-api';
import { placeOrder, retryOrder, useCheckoutAttempt, type CheckoutAttempt } from '@/lib/checkout';
import { useCart } from '@/store/cart';
import type { OrderRequest, PlacedOrder } from '@/types/order';
import { CartContents } from './cart-contents';
import { CheckoutForm } from './checkout-form';

export function CheckoutView() {
  const router = useRouter();
  const cart = useCart((state) => state.cart);
  const attempt = useCheckoutAttempt();
  const { error, run } = useAction();
  /** From where an order is on its way. Stays set after success, until the next page is open. */
  const [sending, setSending] = useState<'form' | 'retry' | null>(null);
  const isSending = useRef(false); // at once, unlike the state, so a double click sends one order
  const [initial, setInitial] = useState<OrderRequest>();

  async function send(from: 'form' | 'retry', request: () => Promise<PlacedOrder>) {
    if (isSending.current) return;
    isSending.current = true;
    setSending(from);
    const failure = await run(async () => {
      const { orderNumber } = await request();
      // Not `push`: going back should not lead to a checkout with an empty bag.
      router.replace(`/order-confirmation/${encodeURIComponent(orderNumber)}`);
    });
    if (!failure) return;
    isSending.current = false;
    setSending(null);
  }

  function retry(pending: CheckoutAttempt) {
    setInitial(pending.request); // for when the API refuses it after all
    void send('retry', () => retryOrder(pending));
  }

  if (attempt === undefined) return <Skeleton className="h-96" />;

  if (attempt && (sending === 'retry' || (sending === null && !attempt.order))) {
    return (
      <div className="mx-auto max-w-lg rounded border border-line bg-surface p-6 text-center">
        <h2 className="heading-sm">We could not confirm your order</h2>
        <p className="mt-2 body-base text-ink-soft">
          The connection was lost before we got an answer, so your order may already be placed. Try
          again to find out. You will not order twice.
        </p>
        {error && (
          <p role="alert" className="mt-3 text-sm text-danger">
            {error.message}
          </p>
        )}
        <Button
          size="md"
          className="mt-6"
          loading={sending === 'retry'}
          onClick={() => retry(attempt)}
        >
          Try again
        </Button>
      </div>
    );
  }

  // The bag is empty once the order is placed, so show what was sent.
  const items = sending && attempt ? attempt.items : (cart?.items ?? []);
  // Loading, failed or empty.
  if (items.length === 0) return <CartContents />;

  return (
    <CheckoutForm
      items={items}
      subtotal={cart?.subtotal ?? 0}
      initial={initial}
      busy={sending !== null}
      error={error}
      onPlace={(draft) => void send('form', () => placeOrder(draft))}
    />
  );
}

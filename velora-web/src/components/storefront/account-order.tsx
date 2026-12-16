'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Button, buttonClass } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { FormError } from '@/components/ui/form-error';
import { LoadError } from '@/components/ui/load-error';
import { Modal } from '@/components/ui/modal';
import { Skeleton } from '@/components/ui/skeleton';
import { useAction, useQuery } from '@/hooks/use-api';
import { api } from '@/lib/api-client';
import { showToast } from '@/store/toast';
import type { CustomerOrder } from '@/types/order';
import { DeliveryAddress } from './delivery-address';
import { OrderSummary } from './order-summary';

export function AccountOrder({ id }: { id: string }) {
  const path = `/orders/${encodeURIComponent(id)}`;
  const { data: order, error, loading, reload } = useQuery<CustomerOrder>(path);
  const [asking, setAsking] = useState(false);
  const { busy, error: cancelError, run } = useAction();

  async function cancel() {
    if (busy) return;
    const failure = await run(() => api.post(`${path}/cancel`, undefined));
    if (!failure) {
      setAsking(false);
      showToast('Your order has been cancelled');
    }
    reload(); // a refusal means that the order has moved on
  }

  if (!order) {
    if (loading) return <Skeleton className="h-96" />;
    // 400: the ID in the address is not a number.
    if (error?.status !== 404 && error?.status !== 400) {
      return <LoadError error={error} onRetry={reload} />;
    }
    return (
      <EmptyState
        icon="bag"
        title="We could not find this order"
        action={
          <Link href="/account/orders" className={buttonClass({ size: 'md' })}>
            Your orders
          </Link>
        }
      />
    );
  }

  const canCancel = order.status === 'PENDING';
  return (
    <div className="space-y-6">
      <OrderSummary order={order} />
      <section
        aria-labelledby="address-heading"
        className="rounded border border-line bg-surface p-5"
      >
        <h2 id="address-heading" className="heading-sm">
          Delivery
        </h2>
        <DeliveryAddress address={order.address} />
        {order.customerNote && (
          <p className="mt-2 body-base wrap-anywhere text-ink-soft">Note: {order.customerNote}</p>
        )}
      </section>
      {canCancel ? (
        <Button variant="secondary" size="md" onClick={() => setAsking(true)}>
          Cancel order
        </Button>
      ) : (
        <p className="body-sm text-ink-soft">
          Need help with this order?{' '}
          <Link href="/contact" className="text-ink underline underline-offset-4">
            Contact us
          </Link>
        </p>
      )}
      {asking && (
        <Modal title="Cancel this order?" onClose={() => setAsking(false)}>
          <div className="space-y-4 body-base">
            {cancelError ? (
              <FormError error={cancelError} />
            ) : (
              <p>Order {order.orderNumber} will not be delivered. You cannot undo this.</p>
            )}
            <div className="flex flex-wrap gap-3">
              {canCancel && (
                <Button variant="danger" size="md" loading={busy} onClick={() => void cancel()}>
                  Yes, cancel it
                </Button>
              )}
              <Button variant="secondary" size="md" onClick={() => setAsking(false)}>
                {canCancel ? 'Keep the order' : 'Close'}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

'use client';

import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { SelectField, TextAreaField, TextField } from '@/components/ui/field';
import { useAction } from '@/hooks/use-api';
import { api } from '@/lib/api-client';
import { formatEnum } from '@/lib/formatters';
import type { AdminOrder, OrderStatus } from '@/types/order';
import { Card, ErrorMessage } from './common';
import { confirmAction } from '@/store/confirm';

/** These end the order and put its items back in stock. */
const ENDINGS: readonly OrderStatus[] = ['CANCELLED', 'FAILED_DELIVERY', 'RETURNED'];

/** Offers only the statuses the order can move to. */
export function OrderStatusForm({
  order,
  onChanged,
}: {
  order: AdminOrder;
  onChanged: () => void;
}) {
  const { busy, error, fields, run } = useAction();

  async function update(status: OrderStatus, details: Record<string, string>) {
    const question = {
      title: `Change this order to “${formatEnum(status)}”?`,
      text: 'Its items go back in stock, and you cannot undo this.',
      action: 'Change status',
    };
    if (ENDINGS.includes(status) && !(await confirmAction(question))) return;
    const failed = await run(() =>
      api.patch(`/admin/orders/${order.id}/status`, { status, ...details }),
    );
    // A refused change means that the order has moved on since it was loaded.
    if (!failed || failed.code === 'INVALID_STATUS_TRANSITION') onChanged();
  }

  return (
    <Card aria-label="Order status">
      <h2 className="mb-3 font-semibold">Order status</h2>
      <p className="mb-3 text-sm">Current: {formatEnum(order.status)}</p>
      <ErrorMessage error={error} />
      {order.nextStatuses.length > 0 ? (
        <StatusFields
          key={order.status} // starts afresh after each change
          order={order}
          busy={busy}
          errors={fields}
          onSubmit={(status, details) => void update(status, details)}
        />
      ) : (
        <p className="text-sm text-ink-soft">This order is closed.</p>
      )}
    </Card>
  );
}

function StatusFields({
  order,
  busy,
  errors,
  onSubmit,
}: {
  order: AdminOrder;
  busy: boolean;
  errors: Record<string, string>;
  onSubmit: (status: OrderStatus, details: Record<string, string>) => void;
}) {
  const [status, setStatus] = useState(order.nextStatuses[0]!);
  const [courierName, setCourierName] = useState(order.courierName ?? '');
  const [trackingCode, setTrackingCode] = useState(order.trackingCode ?? '');
  const [note, setNote] = useState('');

  function submit(event: FormEvent) {
    event.preventDefault();
    const details = Object.entries({ courierName, trackingCode, note })
      .map(([name, value]) => [name, value.trim()] as const)
      .filter(([, value]) => value !== '');
    onSubmit(status, Object.fromEntries(details));
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <SelectField
        label="New status"
        value={status}
        error={errors.status}
        options={order.nextStatuses.map((value) => ({ value, label: formatEnum(value) }))}
        onChange={({ target }) => setStatus(target.value as OrderStatus)}
      />
      <TextField
        label="Courier name (optional)"
        maxLength={80}
        value={courierName}
        error={errors.courierName}
        onChange={({ target }) => setCourierName(target.value)}
      />
      <TextField
        label="Tracking code (optional)"
        maxLength={100}
        value={trackingCode}
        error={errors.trackingCode}
        onChange={({ target }) => setTrackingCode(target.value)}
      />
      <TextAreaField
        label="Internal note (optional)"
        rows={2}
        maxLength={255}
        value={note}
        error={errors.note}
        hint="The customer does not see this."
        onChange={({ target }) => setNote(target.value)}
      />
      <Button
        type="submit"
        variant={ENDINGS.includes(status) ? 'danger' : 'primary'}
        disabled={busy}
        className="w-full"
      >
        {busy ? 'Saving…' : 'Update status'}
      </Button>
    </form>
  );
}

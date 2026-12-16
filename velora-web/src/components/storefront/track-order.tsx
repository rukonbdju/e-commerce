'use client';

import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/field';
import { FormError } from '@/components/ui/form-error';
import { PhoneField } from '@/components/ui/phone-field';
import { useAction } from '@/hooks/use-api';
import { api, ApiError } from '@/lib/api-client';
import { useCheckoutAttempt } from '@/lib/checkout';
import { parseBdPhone, PHONE_ERROR } from '@/lib/validators';
import type { TrackedOrder } from '@/types/order';
import { OrderSummary } from './order-summary';

const NO_MATCH =
  'We could not find an order with this number and phone. Please check both and try again.';

export function TrackOrder() {
  const attempt = useCheckoutAttempt();
  const [edited, setEdited] = useState<{ orderNumber?: string; phone?: string }>({});
  // Starts with the order that this tab just placed, if any.
  const placed = attempt?.order && {
    orderNumber: attempt.order.orderNumber,
    phone: attempt.request.phone,
  };
  const { orderNumber, phone } = { orderNumber: '', phone: '', ...placed, ...edited };
  const [phoneError, setPhoneError] = useState<string>();
  const [order, setOrder] = useState<TrackedOrder | null>(null);
  const { busy, error, fields, run } = useAction();

  function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const phoneIsValid = parseBdPhone(phone) !== undefined;
    setPhoneError(phoneIsValid ? undefined : PHONE_ERROR);
    if (!phoneIsValid) return;
    setOrder(null);
    void run(async () => {
      const request = { orderNumber: orderNumber.trim(), phone };
      setOrder((await api.post<TrackedOrder>('/orders/track', request)).data);
    });
  }

  return (
    <div className="space-y-8">
      <form
        onSubmit={submit}
        className="mx-auto max-w-[420px] space-y-4 rounded border border-line bg-surface p-5"
      >
        <FormError
          error={error?.status === 404 ? new ApiError(404, error.code, NO_MATCH) : error}
        />
        <TextField
          label="Order number"
          size="md"
          required
          maxLength={32}
          autoComplete="off"
          autoCapitalize="characters"
          placeholder="VLR-20261211-0001"
          value={orderNumber}
          error={fields.orderNumber}
          onChange={({ target }) => setEdited({ ...edited, orderNumber: target.value })}
        />
        <PhoneField
          label="Mobile number used for the order"
          required
          value={phone}
          error={phoneError ?? fields.phone}
          onValueChange={(value) => {
            setPhoneError(undefined);
            setEdited({ ...edited, phone: value });
          }}
        />
        <Button type="submit" size="md" loading={busy} className="w-full">
          Track order
        </Button>
      </form>
      <div aria-live="polite" className="mx-auto max-w-2xl">
        {order && <OrderSummary order={order} />}
      </div>
    </div>
  );
}

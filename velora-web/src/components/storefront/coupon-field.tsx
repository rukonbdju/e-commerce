'use client';

import { useState, type KeyboardEvent } from 'react';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/field';
import { useAction } from '@/hooks/use-api';
import { api } from '@/lib/api-client';
import { tokenHeader } from '@/lib/cart';

export interface AppliedCoupon {
  code: string;
  /** Unknown when the form came back filled in. */
  discountAmount?: number;
}

/** Part of the checkout form, so not a form itself. `problem` is why an applied code fails. */
export function CouponField({
  applied,
  problem,
  onChange,
}: {
  applied: AppliedCoupon | null;
  problem?: string;
  onChange: (coupon: AppliedCoupon | null) => void;
}) {
  const [text, setText] = useState('');
  const { busy, error, run } = useAction();

  async function apply() {
    const code = text.trim();
    if (!code || busy) return;
    await run(async () => {
      const { data } = await api.post<Required<AppliedCoupon>>(
        '/coupons/validate',
        { code },
        tokenHeader(),
      );
      onChange({ code: data.code, discountAmount: data.discountAmount });
      setText('');
    });
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key !== 'Enter') return;
    event.preventDefault(); // would place the order
    void apply();
  }

  if (applied) {
    return (
      <div className="flex items-center justify-between gap-2">
        {problem ? (
          <p role="alert" className="text-sm text-danger">
            {applied.code}: {problem}
          </p>
        ) : (
          <p role="status" className="text-sm text-success">
            {applied.code} applied
          </p>
        )}
        <Button
          variant="link"
          size="md"
          aria-label={`Remove coupon ${applied.code}`}
          onClick={() => onChange(null)}
        >
          Remove
        </Button>
      </div>
    );
  }

  return (
    <div className="flex items-start gap-2">
      <div className="min-w-0 grow">
        <TextField
          label="Coupon code"
          size="md"
          maxLength={40}
          autoComplete="off"
          autoCapitalize="characters"
          value={text}
          error={error?.message}
          onChange={({ target }) => setText(target.value)}
          onKeyDown={onKeyDown}
        />
      </div>
      <Button
        variant="secondary"
        size="md"
        className="mt-6"
        loading={busy}
        onClick={() => void apply()}
      >
        Apply
      </Button>
    </div>
  );
}

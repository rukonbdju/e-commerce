'use client';

import { useState, type FormEvent } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/field';
import { useAction } from '@/hooks/use-api';
import { api } from '@/lib/api-client';
import { formatBDT, formatDateTime } from '@/lib/formatters';
import type { AdminOrder } from '@/types/order';
import { Card, ErrorMessage } from './common';
import { confirmAction } from '@/store/confirm';

/** Cash can be recorded, or a mistake undone, only while the order is delivered. */
export function OrderCash({ order, onChanged }: { order: AdminOrder; onChanged: () => void }) {
  const { id, status, totalPayable, isCashCollected, cashCollectedAmount, cashCollectedAt } = order;
  const [amount, setAmount] = useState(String(totalPayable));
  const { busy, error, fields, run } = useAction();
  const delivered = status === 'DELIVERED';

  async function save(body: object) {
    const failed = await run(() => api.patch(`/admin/orders/${id}/cash-collection`, body));
    if (!failed) onChanged();
  }

  function collect(event: FormEvent) {
    event.preventDefault();
    void save({ isCashCollected: true, cashCollectedAmount: Number(amount) });
  }

  async function undo() {
    const title = 'Mark the cash as not collected?';
    if (await confirmAction({ title, action: 'Mark as not collected' })) {
      await save({ isCashCollected: false });
    }
  }

  return (
    <Card aria-label="Cash collection" className="space-y-3 text-sm">
      <h2 className="text-base font-semibold">Cash collection</h2>
      <ErrorMessage error={error} />
      {isCashCollected ? (
        <>
          <p>
            <Badge tone="success">Collected</Badge> {formatBDT(cashCollectedAmount ?? 0)}
            {cashCollectedAt && ` on ${formatDateTime(cashCollectedAt)}`}
          </p>
          {delivered && (
            <Button variant="link" disabled={busy} onClick={() => void undo()}>
              Undo
            </Button>
          )}
        </>
      ) : (
        <>
          <p>
            <Badge>Not collected</Badge>
          </p>
          {delivered ? (
            <form onSubmit={collect} className="space-y-3">
              <TextField
                label="Amount collected (৳)"
                type="number"
                min={0}
                step="0.01"
                required
                value={amount}
                error={fields.cashCollectedAmount}
                onChange={({ target }) => setAmount(target.value)}
              />
              <Button type="submit" disabled={busy} className="w-full">
                {busy ? 'Saving…' : 'Mark cash collected'}
              </Button>
            </form>
          ) : (
            <p className="text-ink-soft">You can record cash while the order is delivered.</p>
          )}
        </>
      )}
    </Card>
  );
}

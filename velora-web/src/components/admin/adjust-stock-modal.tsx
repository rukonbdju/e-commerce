'use client';

import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { SelectField, TextField } from '@/components/ui/field';
import { Modal } from '@/components/ui/modal';
import { useAction } from '@/hooks/use-api';
import { api } from '@/lib/api-client';
import type { MANUAL_MOVEMENTS, ProductVariant } from '@/types/catalog';
import { ErrorMessage } from './common';

const REASONS: { value: (typeof MANUAL_MOVEMENTS)[number] | ''; label: string }[] = [
  { value: '', label: 'Choose a reason' },
  { value: 'MANUAL_RESTOCK', label: 'Restock' },
  { value: 'MANUAL_DAMAGED', label: 'Damaged' },
  { value: 'MANUAL_CORRECTION', label: 'Correction' },
];

export function AdjustStockModal({
  variant: { id, sku, stockQuantity },
  onClose,
  onSaved,
}: {
  variant: Pick<ProductVariant, 'id' | 'sku' | 'stockQuantity'>;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [change, setChange] = useState('');
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const { busy, error, fields, run } = useAction();

  const changeAmount = Number(change);
  const newStock = stockQuantity + changeAmount;
  let problem: string | undefined;
  if (change !== '') {
    if (!Number.isInteger(changeAmount) || changeAmount === 0) {
      problem = 'Enter a whole number other than 0.';
    } else if (newStock < 0) {
      problem = `Only ${stockQuantity} in stock.`;
    }
  }
  const isValid = change !== '' && !problem;

  async function submit(event: FormEvent) {
    event.preventDefault();
    const body = { variantId: id, changeAmount, reason, note: note.trim() || null };
    if (!(await run(() => api.post('/admin/inventory/adjust', body)))) onSaved();
  }

  return (
    <Modal title="Adjust stock" onClose={onClose}>
      <p className="mb-4 text-sm text-ink-soft">
        {sku}: {stockQuantity} in stock
      </p>
      <ErrorMessage error={error} />
      <form onSubmit={(event) => void submit(event)} className="space-y-4">
        <TextField
          label="Change"
          type="number"
          step={1}
          autoFocus
          value={change}
          error={problem ?? fields.changeAmount}
          hint="For example 50 to add, or -2 to take away."
          onChange={({ target }) => setChange(target.value)}
        />
        <SelectField
          label="Reason"
          options={REASONS}
          value={reason}
          error={fields.reason}
          onChange={({ target }) => setReason(target.value)}
        />
        <TextField
          label="Note (optional)"
          maxLength={255}
          value={note}
          error={fields.note}
          onChange={({ target }) => setNote(target.value)}
        />
        <p aria-live="polite" className="text-sm">
          {isValid && `New stock: ${newStock}`}
        </p>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy || !isValid || !reason}>
            {busy ? 'Saving…' : 'Adjust'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

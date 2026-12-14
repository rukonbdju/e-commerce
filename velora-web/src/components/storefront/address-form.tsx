'use client';

import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { CheckboxField, TextField } from '@/components/ui/field';
import { FormError } from '@/components/ui/form-error';
import { PhoneField } from '@/components/ui/phone-field';
import { useAction } from '@/hooks/use-api';
import { api } from '@/lib/api-client';
import { parseBdPhone, PHONE_ERROR } from '@/lib/validators';
import { useAuth } from '@/store/auth';
import type { SavedAddress } from '@/types/order';
import { AddressFields } from './address-fields';

/** Adds an address, or changes the given one. */
export function AddressForm({ address, onSaved }: { address?: SavedAddress; onSaved: () => void }) {
  const [form, setForm] = useState(() => {
    const user = useAuth.getState().session?.user;
    return {
      label: address?.label ?? '',
      recipientName: address?.recipientName ?? user?.fullName ?? '',
      phone: address?.phone ?? user?.phone ?? '',
      division: address?.division ?? '',
      district: address?.district ?? '',
      area: address?.area ?? '',
      streetAddress: address?.streetAddress ?? '',
      postalCode: address?.postalCode ?? '',
      isDefault: address?.isDefault ?? false,
    };
  });
  const [phoneError, setPhoneError] = useState<string>();
  const { busy, error, fields, run } = useAction();
  const set = (changes: Partial<typeof form>) => setForm({ ...form, ...changes });

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const phoneIsValid = parseBdPhone(form.phone) !== undefined;
    setPhoneError(phoneIsValid ? undefined : PHONE_ERROR);
    if (!phoneIsValid) return;
    const values = {
      ...form,
      label: form.label.trim() || null,
      postalCode: form.postalCode.trim() || null,
    };
    const failure = await run(() =>
      address
        ? api.patch(`/account/addresses/${address.id}`, values)
        : api.post('/account/addresses', values),
    );
    if (!failure) onSaved();
  }

  return (
    <form onSubmit={(event) => void submit(event)} className="space-y-4">
      <FormError error={error} />
      <TextField
        label="Name of this address (optional)"
        size="md"
        maxLength={40}
        autoComplete="off"
        placeholder="Home, office..."
        value={form.label}
        error={fields.label}
        onChange={({ target }) => set({ label: target.value })}
      />
      <TextField
        label="Full name *"
        size="md"
        required
        maxLength={120}
        autoComplete="name"
        value={form.recipientName}
        error={fields.recipientName}
        onChange={({ target }) => set({ recipientName: target.value })}
      />
      <PhoneField
        label="Bangladesh mobile number *"
        required
        value={form.phone}
        error={phoneError ?? fields.phone}
        onValueChange={(phone) => {
          setPhoneError(undefined);
          set({ phone });
        }}
      />
      <AddressFields value={form} errors={fields} onChange={set} />
      <TextField
        label="Street, house and flat *"
        size="md"
        required
        maxLength={500}
        autoComplete="street-address"
        value={form.streetAddress}
        error={fields.streetAddress}
        onChange={({ target }) => set({ streetAddress: target.value })}
      />
      <TextField
        label="Postal code (optional)"
        size="md"
        inputMode="numeric"
        maxLength={20}
        autoComplete="postal-code"
        value={form.postalCode}
        error={fields.postalCode}
        onChange={({ target }) => set({ postalCode: target.value })}
      />
      {/* One address always is the default, so it can't be switched off here. */}
      {!address?.isDefault && (
        <CheckboxField
          label="Use as my default address"
          checked={form.isDefault}
          onChange={({ target }) => set({ isDefault: target.checked })}
        />
      )}
      <Button type="submit" size="md" loading={busy} className="w-full">
        Save address
      </Button>
    </form>
  );
}

'use client';

import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { TextAreaField, TextField } from '@/components/ui/field';
import { useAction } from '@/hooks/use-api';
import { api } from '@/lib/api-client';
import { showToast } from '@/store/toast';
import type { AdminSettings } from '@/types/storefront';
import { Card, ErrorMessage } from './common';

interface SettingsField {
  name: keyof AdminSettings;
  label: string;
  type?: 'text' | 'email' | 'tel' | 'url' | 'number' | 'textarea';
  hint?: string;
  /** May be left blank, which clears it. */
  optional?: true;
}

const SECTIONS: { title: string; fields: SettingsField[] }[] = [
  {
    title: 'Store',
    fields: [
      { name: 'storeName', label: 'Store name' },
      { name: 'tagline', label: 'Tagline', optional: true },
      {
        name: 'logoUrl',
        label: 'Logo address',
        type: 'url',
        optional: true,
        hint: 'The https:// address of an image in ImageKit.',
      },
      {
        name: 'orderPrefix',
        label: 'Order number prefix',
        hint: 'Capital letters and digits. Applies to new orders only.',
      },
    ],
  },
  {
    title: 'Contact',
    fields: [
      { name: 'supportEmail', label: 'Support email', type: 'email' },
      { name: 'supportPhone', label: 'Support phone', type: 'tel' },
      { name: 'storeAddress', label: 'Store address', type: 'textarea', optional: true },
    ],
  },
  {
    title: 'Orders and delivery',
    fields: [
      { name: 'maxCodAmount', label: 'Highest order total (৳)', type: 'number' },
      { name: 'maxCodItems', label: 'Most items per order', type: 'number' },
      {
        name: 'freeDeliveryThreshold',
        label: 'Free delivery from (৳)',
        type: 'number',
        optional: true,
        hint: 'The subtotal after discount. Leave it blank to always charge for delivery.',
      },
    ],
  },
];

const FIELDS = SECTIONS.flatMap(({ fields }) => fields);

export function SettingsForm({ settings }: { settings: AdminSettings }) {
  const [values, setValues] = useState(() =>
    Object.fromEntries(FIELDS.map(({ name }) => [name, String(settings[name] ?? '')])),
  );
  const { busy, error, fields: errors, run } = useAction();
  const isMissing = ({ name, optional }: SettingsField) => !optional && !values[name]!.trim();

  async function submit(event: FormEvent) {
    event.preventDefault();
    const body = Object.fromEntries(
      FIELDS.map(({ name, type }) => {
        const value = values[name]!.trim();
        if (value === '') return [name, null];
        return [name, type === 'number' ? Number(value) : value];
      }),
    );
    const failed = await run(() => api.patch('/admin/settings', body));
    if (!failed) showToast('Settings saved');
  }

  return (
    <form onSubmit={(event) => void submit(event)} noValidate className="max-w-2xl space-y-4">
      {SECTIONS.map(({ title, fields }) => (
        <Card key={title} aria-label={title} className="space-y-4">
          <h2 className="font-semibold">{title}</h2>
          {fields.map((field) => {
            const { name, label, type = 'text', hint } = field;
            const error = isMissing(field) ? 'This field is required.' : errors[name];
            const props = { label, hint, error, value: values[name]! };
            const set = (value: string) => setValues({ ...values, [name]: value });
            return type === 'textarea' ? (
              <TextAreaField key={name} {...props} onChange={({ target }) => set(target.value)} />
            ) : (
              <TextField
                key={name}
                {...props}
                type={type}
                onChange={({ target }) => set(target.value)}
              />
            );
          })}
        </Card>
      ))}
      <ErrorMessage error={error} />
      <Button type="submit" disabled={busy || FIELDS.some(isMissing)}>
        {busy ? 'Saving…' : 'Save settings'}
      </Button>
    </form>
  );
}

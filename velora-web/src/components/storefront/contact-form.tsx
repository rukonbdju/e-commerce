'use client';

import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { TextAreaField, TextField } from '@/components/ui/field';
import { PhoneField } from '@/components/ui/phone-field';
import { useAction } from '@/hooks/use-api';
import { api } from '@/lib/api-client';
import { parseBdPhone } from '@/lib/validators';

const EMPTY = { name: '', email: '', phone: '', message: '' };

export function ContactForm() {
  const [form, setForm] = useState(EMPTY);
  const [phoneError, setPhoneError] = useState<string>();
  const [sent, setSent] = useState(false);
  const { busy, error, fields, run } = useAction();
  const set = (changes: Partial<typeof EMPTY>) => setForm({ ...form, ...changes });

  async function submit(event: FormEvent) {
    event.preventDefault();
    const { phone, ...required } = form;
    const invalid = phone !== '' && !parseBdPhone(phone);
    setPhoneError(invalid ? 'Enter a mobile number such as 01712345678.' : undefined);
    if (invalid) return;
    const failure = await run(() =>
      api.post('/contact', { ...required, phone: phone || undefined }),
    );
    if (!failure) setSent(true);
  }

  if (sent) {
    return (
      <p role="status" className="rounded border border-success p-4 text-success">
        Thank you. We have your message and will reply by email.
      </p>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error.status === 429
            ? 'You have sent several messages already. Please try again in 15 minutes.'
            : error.message}
        </p>
      )}
      <TextField
        label="Name"
        size="md"
        required
        maxLength={120}
        autoComplete="name"
        value={form.name}
        error={fields.name}
        onChange={({ target }) => set({ name: target.value })}
      />
      <TextField
        label="Email"
        type="email"
        size="md"
        required
        maxLength={191}
        autoComplete="email"
        value={form.email}
        error={fields.email}
        onChange={({ target }) => set({ email: target.value })}
      />
      <PhoneField
        label="Phone (optional)"
        value={form.phone}
        error={phoneError ?? fields.phone}
        onValueChange={(phone) => set({ phone })}
      />
      <TextAreaField
        label="Message"
        size="md"
        required
        rows={6}
        maxLength={2000}
        value={form.message}
        error={fields.message}
        onChange={({ target }) => set({ message: target.value })}
      />
      <Button type="submit" size="md" loading={busy}>
        Send message
      </Button>
    </form>
  );
}

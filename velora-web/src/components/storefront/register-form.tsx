'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/field';
import { FormError } from '@/components/ui/form-error';
import { PhoneField } from '@/components/ui/phone-field';
import { useAction } from '@/hooks/use-api';
import { useLeaveWhenSignedIn } from '@/hooks/use-leave-when-signed-in';
import { register } from '@/lib/api-client';
import { isStrongPassword, parseBdPhone, PHONE_ERROR } from '@/lib/validators';
import { NewPasswordField } from './new-password-field';

const EMPTY = { fullName: '', email: '', phone: '', password: '' };

export function RegisterForm({ next }: { next: string }) {
  const leaving = useLeaveWhenSignedIn(next);
  const [form, setForm] = useState(EMPTY);
  const [phoneError, setPhoneError] = useState<string>();
  const { busy, error, fields, run } = useAction();
  const set = (changes: Partial<typeof EMPTY>) => setForm({ ...form, ...changes });

  function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || leaving) return;
    const phoneIsValid = parseBdPhone(form.phone) !== undefined;
    setPhoneError(phoneIsValid ? undefined : PHONE_ERROR);
    // The list under the password shows what is missing.
    if (!phoneIsValid || !isStrongPassword(form.password)) return;
    void run(() => register({ ...form, fullName: form.fullName.trim() }));
  }

  return (
    <>
      <form onSubmit={submit} className="space-y-4">
        <FormError error={error} />
        <TextField
          label="Full name"
          size="md"
          required
          maxLength={120}
          autoComplete="name"
          value={form.fullName}
          error={fields.fullName}
          onChange={({ target }) => set({ fullName: target.value })}
        />
        <TextField
          label="Email"
          type="email"
          size="md"
          required
          maxLength={191}
          autoComplete="username"
          value={form.email}
          error={fields.email}
          onChange={({ target }) => set({ email: target.value })}
        />
        <PhoneField
          label="Bangladesh mobile number"
          required
          value={form.phone}
          error={phoneError ?? fields.phone}
          onValueChange={(phone) => {
            setPhoneError(undefined);
            set({ phone });
          }}
        />
        <NewPasswordField
          label="Password"
          value={form.password}
          error={fields.password}
          onValueChange={(password) => set({ password })}
        />
        <Button type="submit" size="md" loading={busy || leaving} className="w-full">
          Create account
        </Button>
      </form>
      <p className="mt-4 text-center body-sm">
        Have an account?{' '}
        <Link
          href={`/login?next=${encodeURIComponent(next)}`}
          className="inline-flex min-h-11 items-center underline underline-offset-4"
        >
          Sign in
        </Link>
      </p>
    </>
  );
}

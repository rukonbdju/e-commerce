'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/field';
import { FormError } from '@/components/ui/form-error';
import { useAction } from '@/hooks/use-api';
import { useLeaveWhenSignedIn } from '@/hooks/use-leave-when-signed-in';
import { login } from '@/lib/api-client';

export function LoginForm({ next }: { next: string }) {
  const leaving = useLeaveWhenSignedIn(next);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { busy, error, fields, run } = useAction();

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!busy && !leaving) void run(() => login(email, password));
  }

  return (
    <>
      <form onSubmit={submit} className="space-y-4">
        <FormError error={error} />
        <TextField
          label="Email"
          type="email"
          size="md"
          required
          maxLength={191}
          autoComplete="username"
          value={email}
          error={fields.email}
          onChange={({ target }) => setEmail(target.value)}
        />
        <div>
          <TextField
            label="Password"
            type="password"
            size="md"
            required
            autoComplete="current-password"
            value={password}
            error={fields.password}
            onChange={({ target }) => setPassword(target.value)}
          />
          <Link
            href="/forgot-password"
            className="inline-flex min-h-11 items-center body-sm underline underline-offset-4"
          >
            Forgot password?
          </Link>
        </div>
        <Button type="submit" size="md" loading={busy || leaving} className="w-full">
          Sign in
        </Button>
      </form>
      <div className="mt-4 flex flex-col items-center body-sm">
        <Link
          href={`/register?next=${encodeURIComponent(next)}`}
          className="flex min-h-11 items-center underline underline-offset-4"
        >
          Create an account
        </Link>
        <Link
          href={/^\/account(\/|$)/.test(next) ? '/' : next}
          className="flex min-h-11 items-center underline underline-offset-4"
        >
          Continue as a guest
        </Link>
      </div>
    </>
  );
}

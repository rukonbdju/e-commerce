'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/field';
import { useAction } from '@/hooks/use-api';
import { claimOrder, type CheckoutAttempt } from '@/lib/checkout';
import { useAuth } from '@/store/auth';

/** Lets a guest keep the order and its address in a new account. */
export function CreateAccount({ attempt }: { attempt: CheckoutAttempt }) {
  const hasAccount = useAuth(({ session }) => session?.user.role === 'CUSTOMER');
  const [email, setEmail] = useState(attempt.request.email ?? '');
  const [password, setPassword] = useState('');
  const [saved, setSaved] = useState(false);
  const { busy, error, fields, run } = useAction();

  if (saved) {
    return (
      <p role="status" className="rounded border border-success p-4 text-success">
        Done. This order is now in your account.
      </p>
    );
  }
  if (!attempt.guest) return null;

  const orderNumber = encodeURIComponent(attempt.order?.orderNumber ?? '');
  // Comes back here, where the order can be added to the account.
  const signIn = `/login?next=${encodeURIComponent(`/order-confirmation/${orderNumber}`)}`;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (!(await run(() => claimOrder(attempt, { email, password })))) setSaved(true);
  }

  return (
    <section
      aria-labelledby="account-heading"
      className="rounded border border-line bg-surface p-5"
    >
      <h2 id="account-heading" className="heading-sm">
        Save your details?
      </h2>
      <p className="mt-1 body-base text-ink-soft">
        {hasAccount
          ? 'Add this order to your account.'
          : 'Set a password to create an account with this order and address. This is optional.'}
      </p>
      <form onSubmit={submit} className="mt-4 space-y-4">
        {error && Object.keys(fields).length === 0 && (
          <p role="alert" className="text-sm text-danger">
            {error.message}{' '}
            {error.code === 'EMAIL_TAKEN' && (
              <Link href={signIn} className="underline underline-offset-4">
                Sign in
              </Link>
            )}
          </p>
        )}
        {!hasAccount && (
          <>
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
            <TextField
              label="Password"
              hint="At least 8 characters, with a letter and a number."
              type="password"
              size="md"
              required
              minLength={8}
              autoComplete="new-password"
              value={password}
              error={fields.password}
              onChange={({ target }) => setPassword(target.value)}
            />
          </>
        )}
        <Button type="submit" variant="secondary" size="md" loading={busy}>
          {hasAccount ? 'Add to my account' : 'Create account'}
        </Button>
      </form>
    </section>
  );
}

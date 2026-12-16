'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/field';
import { useAction } from '@/hooks/use-api';
import { ApiError, login, logout } from '@/lib/api-client';
import { useAuth } from '@/store/auth';
import { Card, ErrorMessage } from './common';

const STORE_NAME = process.env.NEXT_PUBLIC_DEFAULT_STORE_NAME ?? 'VELORA';

export function LoginForm({ next }: { next: string }) {
  const router = useRouter();
  const isAdmin = useAuth(({ session }) => session?.user.role === 'ADMIN');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { busy, error, fields, run } = useAction();

  useEffect(() => {
    if (isAdmin) router.replace(next);
  }, [isAdmin, next, router]);

  function submit(event: FormEvent) {
    event.preventDefault();
    void run(async () => {
      const { user } = await login(email, password);
      if (user.role === 'ADMIN') return;
      await logout();
      throw new ApiError(403, 'NOT_ADMIN', 'This account cannot use the admin area.');
    });
  }

  return (
    <div data-admin className="grid min-h-dvh bg-admin lg:grid-cols-2">
      <div className="hidden flex-col justify-between bg-ink p-12 text-white lg:flex">
        <p className="font-display text-3xl font-semibold tracking-[0.14em]">{STORE_NAME}</p>
        <p className="max-w-md font-display text-5xl leading-tight">
          Orders, stock and cash, all in one place.
        </p>
        <span aria-hidden className="h-1 w-24 bg-gold" />
      </div>
      <main className="grid place-items-center p-4">
        <Card className="w-full max-w-sm md:p-8">
          <p className="mb-6 font-display text-2xl font-semibold tracking-[0.14em] lg:hidden">
            {STORE_NAME}
          </p>
          <h1 className="text-xl font-semibold">Admin login</h1>
          <p className="mt-1 mb-6 text-sm text-ink-soft">Sign in to manage the store.</p>
          <ErrorMessage error={error} />
          <form onSubmit={submit} className="space-y-4">
            <TextField
              label="Email"
              type="email"
              autoComplete="username"
              required
              value={email}
              error={fields.email}
              onChange={(event) => setEmail(event.target.value)}
            />
            <TextField
              label="Password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              error={fields.password}
              onChange={(event) => setPassword(event.target.value)}
            />
            <Button type="submit" disabled={busy || isAdmin} className="w-full">
              {busy || isAdmin ? 'Logging in…' : 'Log in'}
            </Button>
          </form>
        </Card>
      </main>
    </div>
  );
}

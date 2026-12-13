'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/field';
import { useAction } from '@/hooks/use-api';
import { ApiError, login, logout } from '@/lib/api-client';
import { useAuth } from '@/store/auth';
import { Card, ErrorMessage } from './common';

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
    <main className="grid min-h-dvh place-items-center bg-admin p-4">
      <Card className="w-full max-w-sm">
        <h1 className="mb-4 text-xl font-semibold">Admin login</h1>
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
  );
}

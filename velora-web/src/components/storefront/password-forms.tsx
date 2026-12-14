'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { Button, buttonClass } from '@/components/ui/button';
import { TextField } from '@/components/ui/field';
import { FormError } from '@/components/ui/form-error';
import { useAction } from '@/hooks/use-api';
import { api } from '@/lib/api-client';
import { isStrongPassword } from '@/lib/validators';
import { setSession } from '@/store/auth';
import { NewPasswordField } from './new-password-field';

/** Never says whether the account exists. */
export function ForgotPasswordForm() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState<string>();
  const { busy, error, fields, run } = useAction();

  function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    void run(async () => {
      const { data } = await api.post<{ message: string }>('/auth/forgot-password', { email });
      setMessage(data.message);
    });
  }

  if (message) {
    return (
      <div role="status" className="space-y-2 body-base">
        <p className="font-medium">{message}.</p>
        <p className="text-ink-soft">
          It works for 30 minutes. If you can&apos;t find the email, please check your spam folder.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <p className="body-base text-ink-soft">
        Enter the email of your account and we will send you a link to choose a new password.
      </p>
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
      <Button type="submit" size="md" loading={busy} className="w-full">
        Send the link
      </Button>
    </form>
  );
}

const newLink = (
  <Link
    href="/forgot-password"
    className={`${buttonClass({ variant: 'secondary', size: 'md' })} w-full`}
  >
    Get a new link
  </Link>
);

/** `token` comes from the link in the email. */
export function ResetPasswordForm({ token }: { token?: string }) {
  const [password, setPassword] = useState('');
  const [done, setDone] = useState(false);
  const { busy, error, fields, run } = useAction();

  function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || !isStrongPassword(password)) return;
    void run(async () => {
      await api.post('/auth/reset-password', { token, password });
      setSession(null); // the API has ended every session
      setDone(true);
    });
  }

  if (done) {
    return (
      <div role="status" className="space-y-4 text-center body-base">
        <p>Your password has been changed.</p>
        <Link href="/login" className={`${buttonClass({ size: 'md' })} w-full`}>
          Sign in
        </Link>
      </div>
    );
  }

  if (!token) {
    return (
      <div className="space-y-4 body-base">
        <p>This link is incomplete. Please open it from the email again, or get a new one.</p>
        {newLink}
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <FormError error={error} />
      {error?.code === 'INVALID_RESET_TOKEN' && newLink}
      <NewPasswordField
        label="New password"
        value={password}
        error={fields.password}
        onValueChange={setPassword}
      />
      <Button type="submit" size="md" loading={busy} className="w-full">
        Change password
      </Button>
    </form>
  );
}

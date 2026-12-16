'use client';

import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/field';
import { FormError } from '@/components/ui/form-error';
import { PhoneField } from '@/components/ui/phone-field';
import { useAction } from '@/hooks/use-api';
import { api, changePassword } from '@/lib/api-client';
import { isStrongPassword, parseBdPhone, PHONE_ERROR } from '@/lib/validators';
import { setSession, useAuth, type SessionUser } from '@/store/auth';
import { showToast } from '@/store/toast';
import { NewPasswordField } from './new-password-field';

const section = 'space-y-4 rounded border border-line bg-surface p-5';

export function ProfileForms() {
  const user = useAuth(({ session }) => session?.user);
  if (!user) return null;
  return (
    <div className="max-w-lg space-y-6">
      <DetailsForm user={user} />
      <PasswordForm email={user.email} />
    </div>
  );
}

function DetailsForm({ user }: { user: SessionUser }) {
  const [fullName, setFullName] = useState(user.fullName);
  const [phone, setPhone] = useState(user.phone ?? '');
  const [phoneError, setPhoneError] = useState<string>();
  const { busy, error, fields, run } = useAction();

  function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const phoneIsValid = parseBdPhone(phone) !== undefined;
    setPhoneError(phoneIsValid ? undefined : PHONE_ERROR);
    if (!phoneIsValid) return;
    void run(async () => {
      const { data } = await api.patch<SessionUser>('/account/profile', { fullName, phone });
      const { session } = useAuth.getState(); // its token may have been renewed meanwhile
      if (session) setSession({ ...session, user: data });
      showToast('Your details have been saved');
    });
  }

  return (
    <form onSubmit={submit} aria-labelledby="details-heading" className={section}>
      <h2 id="details-heading" className="heading-sm">
        Your details
      </h2>
      <FormError error={error} />
      <TextField
        label="Full name"
        size="md"
        required
        maxLength={120}
        autoComplete="name"
        value={fullName}
        error={fields.fullName}
        onChange={({ target }) => setFullName(target.value)}
      />
      <PhoneField
        label="Bangladesh mobile number"
        required
        value={phone}
        error={phoneError ?? fields.phone}
        onValueChange={(value) => {
          setPhoneError(undefined);
          setPhone(value);
        }}
      />
      <TextField
        label="Email"
        size="md"
        hint="You sign in with this email. It cannot be changed here."
        disabled
        value={user.email}
      />
      <Button type="submit" size="md" loading={busy}>
        Save changes
      </Button>
    </form>
  );
}

function PasswordForm({ email }: { email: string }) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [password, setPassword] = useState('');
  const { busy, error, fields, run } = useAction();

  function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || !isStrongPassword(password)) return;
    void run(async () => {
      await changePassword({ currentPassword, password });
      setCurrentPassword('');
      setPassword('');
      showToast('Your password has been changed');
    });
  }

  return (
    <form onSubmit={submit} aria-labelledby="password-heading" className={section}>
      <div>
        <h2 id="password-heading" className="heading-sm">
          Password
        </h2>
        <p className="mt-1 body-sm text-ink-soft">
          Changing it signs you out on all your other devices.
        </p>
      </div>
      <FormError error={error} />
      {/* Tells password managers which account this is. */}
      <input type="text" autoComplete="username" value={email} readOnly hidden />
      <TextField
        label="Current password"
        type="password"
        size="md"
        required
        autoComplete="current-password"
        value={currentPassword}
        error={fields.currentPassword}
        onChange={({ target }) => setCurrentPassword(target.value)}
      />
      <NewPasswordField
        label="New password"
        value={password}
        error={fields.password}
        onValueChange={setPassword}
      />
      <Button type="submit" size="md" loading={busy}>
        Change password
      </Button>
    </form>
  );
}

import type { Metadata } from 'next';
import { AuthCard } from '@/components/storefront/auth-card';
import { ResetPasswordForm } from '@/components/storefront/password-forms';

export const metadata: Metadata = {
  title: 'Choose a new password',
  robots: { index: false, follow: false },
  referrer: 'no-referrer', // the address has the secret token in it
};

export default async function ResetPasswordPage({ searchParams }: PageProps<'/reset-password'>) {
  const { token } = await searchParams;
  return (
    <AuthCard title="Choose a new password">
      <ResetPasswordForm token={typeof token === 'string' ? token : undefined} />
    </AuthCard>
  );
}

import type { Metadata } from 'next';
import { AuthCard } from '@/components/storefront/auth-card';
import { ForgotPasswordForm } from '@/components/storefront/password-forms';

export const metadata: Metadata = {
  title: 'Forgot password',
  robots: { index: false, follow: false },
};

export default function ForgotPasswordPage() {
  return (
    <AuthCard title="Forgot password">
      <ForgotPasswordForm />
    </AuthCard>
  );
}

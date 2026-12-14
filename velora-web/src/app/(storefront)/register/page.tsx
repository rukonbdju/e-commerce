import type { Metadata } from 'next';
import { AuthCard } from '@/components/storefront/auth-card';
import { RegisterForm } from '@/components/storefront/register-form';
import { safeNextPath } from '@/lib/navigation';

export const metadata: Metadata = {
  title: 'Create an account',
  robots: { index: false, follow: false },
};

export default async function RegisterPage({ searchParams }: PageProps<'/register'>) {
  const { next } = await searchParams;
  return (
    <AuthCard title="Create an account">
      <RegisterForm next={safeNextPath(next)} />
    </AuthCard>
  );
}

import type { Metadata } from 'next';
import { AuthCard } from '@/components/storefront/auth-card';
import { LoginForm } from '@/components/storefront/login-form';
import { safeNextPath } from '@/lib/navigation';

export const metadata: Metadata = {
  title: 'Sign in',
  robots: { index: false, follow: false },
};

export default async function LoginPage({ searchParams }: PageProps<'/login'>) {
  const { next } = await searchParams;
  return (
    <AuthCard title="Sign in">
      <LoginForm next={safeNextPath(next)} />
    </AuthCard>
  );
}

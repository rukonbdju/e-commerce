import { LoginForm } from '@/components/admin/login-form';
import { safeAdminPath } from '@/lib/admin-catalog';

export default async function AdminLoginPage({ searchParams }: PageProps<'/admin/login'>) {
  const { next } = await searchParams;
  return <LoginForm next={safeAdminPath(typeof next === 'string' ? next : undefined)} />;
}

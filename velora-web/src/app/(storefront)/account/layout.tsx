import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { AccountShell } from '@/components/storefront/account-shell';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function AccountLayout({ children }: { children: ReactNode }) {
  return (
    <div className="container-page py-6 lg:py-10">
      <AccountShell>{children}</AccountShell>
    </div>
  );
}

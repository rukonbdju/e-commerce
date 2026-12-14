'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { useAction, useQuery } from '@/hooks/use-api';
import { logout, restoreSession } from '@/lib/api-client';
import { useAuth } from '@/store/auth';
import { Button } from '@/components/ui/button';
import { ErrorMessage } from './common';

// Add a page here when its task builds it.
const PAGES = [
  ['/admin', 'Dashboard'],
  ['/admin/products', 'Products'],
  ['/admin/categories', 'Categories'],
  ['/admin/attributes', 'Attributes'],
  ['/admin/inventory', 'Inventory'],
  ['/admin/orders', 'Orders'],
  ['/admin/customers', 'Customers'],
  ['/admin/delivery-zones', 'Delivery zones'],
  ['/admin/coupons', 'Coupons'],
  ['/admin/reviews', 'Reviews'],
  ['/admin/reports', 'Reports'],
  ['/admin/settings', 'Settings'],
] as const;

/** Every admin address starts like the dashboard's. */
const isCurrent = (href: string, pathname: string) =>
  href === '/admin' ? pathname === href : pathname.startsWith(href);

/** How many orders wait for confirmation. Counts again on every page change. */
function PendingOrders() {
  const total = useQuery('/admin/orders', { status: 'PENDING', limit: 1 }).meta?.total;
  if (!total) return null;
  return (
    <span className="relative ml-auto rounded-full bg-white px-2 py-0.5 text-xs font-medium text-ink">
      {total}
      <span className="sr-only"> pending</span>
    </span>
  );
}

/**
 * Sidebar and sign-in check. The check is for convenience and runs in the browser, because
 * the refresh cookie only goes to the API, which protects every admin endpoint itself.
 */
export function AdminShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { session, signedOut } = useAuth();
  const { error, run } = useAction();
  const { busy: leaving, error: logoutError, run: runLogout } = useAction();

  const isAdmin = session?.user.role === 'ADMIN';
  const mustLogIn = signedOut || (session !== null && !isAdmin);

  useEffect(() => {
    if (!useAuth.getState().session) void run(restoreSession);
  }, [run]);

  useEffect(() => {
    if (!mustLogIn) return;
    const here = window.location.pathname + window.location.search;
    router.replace(`/admin/login?next=${encodeURIComponent(here)}`);
  }, [mustLogIn, router]);

  if (!isAdmin) {
    return (
      <main className="mx-auto max-w-md p-6">
        {error && !signedOut ? (
          <ErrorMessage error={error} onRetry={() => void run(restoreSession)} />
        ) : (
          <p className="text-center text-sm text-ink-soft">Loading…</p>
        )}
      </main>
    );
  }

  return (
    <div className="min-h-dvh bg-admin md:flex print:bg-white">
      <aside className="print:hidden bg-ink text-white md:sticky md:top-0 md:flex md:h-dvh md:w-56 md:shrink-0 md:flex-col md:p-4">
        <div className="flex items-center justify-between px-4 pt-3 md:mb-6 md:px-3">
          <p className="font-semibold tracking-widest">
            {process.env.NEXT_PUBLIC_DEFAULT_STORE_NAME ?? 'VELORA'}
          </p>
          <button
            type="button"
            disabled={leaving}
            onClick={() => void runLogout(logout)}
            className="min-h-11 text-sm underline underline-offset-4 outline-white"
          >
            Log out
          </button>
        </div>
        <nav aria-label="Admin" className="flex gap-1 overflow-x-auto p-2 md:flex-col md:p-0">
          {PAGES.map(([href, label]) => (
            <Link
              key={href}
              href={href}
              aria-current={isCurrent(href, pathname) ? 'page' : undefined}
              className="flex min-h-11 items-center rounded px-3 text-sm -outline-offset-2 outline-white hover:bg-white/10 aria-[current]:bg-white/15 aria-[current]:font-medium"
            >
              {label}
              {href === '/admin/orders' && <PendingOrders key={pathname} />}
            </Link>
          ))}
        </nav>
      </aside>
      <main className="min-w-0 flex-1 p-4 md:p-6 print:p-0">
        <ErrorMessage error={logoutError} />
        {children}
      </main>
    </div>
  );
}

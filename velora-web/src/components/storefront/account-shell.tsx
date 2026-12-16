'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { FormError } from '@/components/ui/form-error';
import { Icon } from '@/components/ui/icons';
import { Skeleton } from '@/components/ui/skeleton';
import { useAction } from '@/hooks/use-api';
import { logout, restoreSession } from '@/lib/api-client';
import { useAuth } from '@/store/auth';

const PAGES = [
  ['/account', 'Overview', 'grid'],
  ['/account/orders', 'Orders', 'box'],
  ['/account/wishlist', 'Wishlist', 'heart'],
  ['/account/addresses', 'Addresses', 'pin'],
  ['/account/profile', 'Profile', 'user'],
] as const;

/**
 * The menu and sign-in check of the account pages. The check runs in the browser, because the
 * refresh cookie only goes to the API, which protects the customer's data itself.
 */
export function AccountShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { session, signedOut } = useAuth();
  const { error, run } = useAction();
  const { busy: leaving, error: logoutError, run: runLogout } = useAction();

  const isCustomer = session?.user.role === 'CUSTOMER';
  const mustLogIn = signedOut || (session !== null && !isCustomer);

  useEffect(() => {
    if (!useAuth.getState().session) void run(restoreSession);
  }, [run]);

  useEffect(() => {
    if (mustLogIn) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [mustLogIn, pathname, router]);

  if (!isCustomer) {
    return error && !signedOut ? (
      <div className="space-y-4 py-12 text-center">
        <FormError error={error} />
        <Button variant="secondary" size="md" onClick={() => void run(restoreSession)}>
          Try again
        </Button>
      </div>
    ) : (
      <div role="status">
        <span className="sr-only">Loading your account</span>
        <Skeleton className="h-96" />
      </div>
    );
  }

  const isCurrent = (href: string) =>
    href === '/account' ? pathname === href : pathname.startsWith(href);

  return (
    <div className="lg:grid lg:grid-cols-[240px_1fr] lg:gap-12">
      <nav
        aria-label="Account"
        className="mb-6 scroll-strip flex gap-2 p-1 lg:mb-0 lg:flex-col lg:gap-1 lg:self-start lg:rounded lg:border lg:border-line lg:bg-surface lg:p-3"
      >
        {PAGES.map(([href, label, icon]) => (
          <Link
            key={href}
            href={href}
            aria-current={isCurrent(href) ? 'page' : undefined}
            className="flex min-h-11 shrink-0 items-center gap-3 rounded-full border border-line px-4 body-sm font-medium transition-colors hover:border-ink lg:hover:border-transparent lg:hover:bg-subtle aria-[current]:border-ink aria-[current]:bg-ink aria-[current]:text-canvas lg:rounded-sm lg:border-transparent lg:aria-[current]:hover:bg-ink"
          >
            <Icon name={icon} className="size-4.5" />
            {label}
          </Link>
        ))}
        <button
          type="button"
          disabled={leaving}
          onClick={() => void runLogout(logout)}
          className="flex min-h-11 shrink-0 items-center gap-3 px-4 text-left body-sm font-medium text-ink-soft hover:text-danger"
        >
          <Icon name="logout" className="size-4.5" />
          Log out
        </button>
      </nav>
      <div className="min-w-0">
        <FormError error={logoutError} />
        {children}
      </div>
    </div>
  );
}

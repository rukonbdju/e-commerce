'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { useAction, useQuery } from '@/hooks/use-api';
import { logout, restoreSession } from '@/lib/api-client';
import { useAuth } from '@/store/auth';
import { Drawer } from '@/components/ui/drawer';
import { Icon, type IconName } from '@/components/ui/icons';
import { ErrorMessage } from './common';
import { ConfirmDialog } from './confirm-dialog';

type Page = readonly [href: string, label: string, icon: IconName];

// Add a page here when its task builds it.
const GROUPS: { title: string; pages: Page[] }[] = [
  {
    title: 'Overview',
    pages: [
      ['/admin', 'Dashboard', 'grid'],
      ['/admin/reports', 'Reports', 'chart'],
    ],
  },
  {
    title: 'Sales',
    pages: [
      ['/admin/orders', 'Orders', 'receipt'],
      ['/admin/customers', 'Customers', 'users'],
      ['/admin/reviews', 'Reviews', 'star'],
      ['/admin/coupons', 'Coupons', 'ticket'],
    ],
  },
  {
    title: 'Catalog',
    pages: [
      ['/admin/products', 'Products', 'tag'],
      ['/admin/inventory', 'Inventory', 'box'],
      ['/admin/categories', 'Categories', 'layers'],
      ['/admin/attributes', 'Attributes', 'sliders'],
    ],
  },
  {
    title: 'Store',
    pages: [
      ['/admin/banners', 'Banners', 'image'],
      ['/admin/delivery-zones', 'Delivery zones', 'truck'],
      ['/admin/settings', 'Settings', 'gear'],
    ],
  },
];

const STORE_NAME = process.env.NEXT_PUBLIC_DEFAULT_STORE_NAME ?? 'VELORA';

/** Every admin address starts like the dashboard's. */
const isCurrent = (href: string, pathname: string) =>
  href === '/admin' ? pathname === href : pathname.startsWith(href);

/** How many orders wait for confirmation. Counts again on every page change. */
function PendingOrders() {
  const total = useQuery('/admin/orders', { status: 'PENDING', limit: 1 }).meta?.total;
  if (!total) return null;
  return (
    <span className="relative ml-auto rounded-full bg-gold px-2 py-0.5 text-xs font-semibold text-ink">
      {total}
      <span className="sr-only"> pending</span>
    </span>
  );
}

/** The pages by subject. Takes its colors from what it is on: the sidebar or the mobile menu. */
function Navigation({ pathname, onNavigate }: { pathname: string; onNavigate?: () => void }) {
  return (
    <nav aria-label="Admin" className="space-y-5">
      {GROUPS.map(({ title, pages }) => (
        <div key={title}>
          <p className="mb-1.5 px-3 text-[0.6875rem] font-semibold tracking-wider uppercase opacity-70">
            {title}
          </p>
          <ul className="space-y-0.5">
            {pages.map(([href, label, icon]) => (
              <li key={href}>
                <Link
                  href={href}
                  onClick={onNavigate}
                  aria-current={isCurrent(href, pathname) ? 'page' : undefined}
                  className="relative flex min-h-11 items-center gap-3 rounded-sm px-3 text-sm -outline-offset-2 outline-current transition-colors hover:bg-current/10 aria-[current]:bg-current/15 aria-[current]:font-semibold aria-[current]:before:absolute aria-[current]:before:inset-y-2.5 aria-[current]:before:left-0 aria-[current]:before:w-0.75 aria-[current]:before:rounded-full aria-[current]:before:bg-gold md:min-h-9"
                >
                  <Icon name={icon} className="size-4.5" />
                  {label}
                  {href === '/admin/orders' && <PendingOrders key={pathname} />}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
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

  const [menuOpen, setMenuOpen] = useState(false);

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
          <p className="mt-[35dvh] animate-pulse text-center text-sm text-ink-soft">Loading…</p>
        )}
      </main>
    );
  }

  const account = (
    <div className="flex items-center gap-3 border-t border-current/15 pt-4">
      <span
        aria-hidden
        className="grid size-9 shrink-0 place-items-center rounded-full bg-gold font-semibold text-ink"
      >
        {session.user.fullName.charAt(0)}
      </span>
      <p className="min-w-0 grow truncate text-sm">{session.user.fullName}</p>
      <button
        type="button"
        aria-label="Log out"
        title="Log out"
        disabled={leaving}
        onClick={() => void runLogout(logout)}
        className="grid size-11 shrink-0 place-items-center rounded-sm outline-current hover:bg-current/10 md:size-9"
      >
        <Icon name="logout" className="size-4.5" />
      </button>
    </div>
  );
  const storeLink = (
    <Link
      href="/"
      target="_blank"
      className="flex min-h-11 items-center gap-3 rounded-sm px-3 text-sm -outline-offset-2 outline-current hover:bg-current/10 md:min-h-9"
    >
      <Icon name="external" className="size-4.5" />
      View store
    </Link>
  );

  return (
    <div data-admin className="min-h-dvh bg-admin md:flex print:bg-white">
      <header className="sticky top-0 z-30 flex items-center justify-between bg-ink px-2 text-white md:hidden print:hidden">
        <button
          type="button"
          aria-label="Open menu"
          aria-haspopup="dialog"
          onClick={() => setMenuOpen(true)}
          className="grid size-12 place-items-center -outline-offset-4 outline-white"
        >
          <Icon name="menu" />
        </button>
        <p className="font-display text-xl font-semibold tracking-[0.14em]">{STORE_NAME}</p>
        <Link
          href="/admin/orders"
          aria-label="Orders"
          className="grid size-12 place-items-center -outline-offset-4 outline-white"
        >
          <Icon name="receipt" />
        </Link>
      </header>
      {menuOpen && (
        <Drawer
          title="Menu"
          side="left"
          onClose={() => setMenuOpen(false)}
          footer={
            <>
              {storeLink}
              <div className="mt-2">{account}</div>
            </>
          }
        >
          <Navigation pathname={pathname} onNavigate={() => setMenuOpen(false)} />
        </Drawer>
      )}
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col bg-ink p-4 text-white md:flex print:hidden">
        <p className="mb-6 px-3 pt-1 font-display text-2xl font-semibold tracking-[0.14em]">
          {STORE_NAME}
        </p>
        <div className="-mx-1 min-h-0 grow overflow-y-auto px-1 pb-4 [scrollbar-color:rgb(255_255_255/0.2)_transparent] [scrollbar-width:thin]">
          <Navigation pathname={pathname} />
        </div>
        <div className="space-y-3">
          {storeLink}
          {account}
        </div>
      </aside>
      <main className="min-w-0 flex-1 p-4 md:p-8 print:p-0">
        <div className="mx-auto max-w-7xl">
          <ErrorMessage error={logoutError} />
          {children}
        </div>
      </main>
      <ConfirmDialog />
    </div>
  );
}

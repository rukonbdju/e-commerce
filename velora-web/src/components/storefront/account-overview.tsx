'use client';

import Link from 'next/link';
import { Icon } from '@/components/ui/icons';
import { useAuth } from '@/store/auth';
import { AccountOrders } from './account-orders';

const LINKS = [
  ['/account/addresses', 'Saved addresses', 'Where we deliver your orders.', 'pin'],
  ['/account/profile', 'Profile and password', 'Your name, phone and sign-in details.', 'user'],
] as const;

export function AccountOverview() {
  const name = useAuth(({ session }) => session?.user.fullName);
  return (
    <div className="space-y-8">
      <h1 className="heading-lg wrap-anywhere">Hello, {name}</h1>
      <section aria-labelledby="recent-heading">
        <div className="mb-3 flex items-center justify-between gap-4">
          <h2 id="recent-heading" className="heading-sm">
            Recent orders
          </h2>
          <Link
            href="/account/orders"
            className="flex min-h-11 items-center body-sm underline underline-offset-4"
          >
            All orders
          </Link>
        </div>
        <AccountOrders latest={3} />
      </section>
      <ul className="grid gap-4 sm:grid-cols-2">
        {LINKS.map(([href, title, text, icon]) => (
          <li key={href}>
            <Link
              href={href}
              className="flex h-full items-start gap-4 rounded border border-line bg-surface p-5 hover:border-ink"
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-subtle text-gold-text">
                <Icon name={icon} />
              </span>
              <span>
                <span className="font-medium">{title}</span>
                <span className="mt-1 block body-sm text-ink-soft">{text}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { CartSync } from '@/components/storefront/cart-sync';
import { Icon } from '@/components/ui/icons';
import { getSettings } from '@/lib/api-server';

export async function generateMetadata(): Promise<Metadata> {
  const { storeName } = await getSettings();
  return { title: { default: storeName, template: `%s | ${storeName}` } };
}

/** Without the menu, search and footer, which lead away from the order. */
export default async function CheckoutLayout({ children }: { children: ReactNode }) {
  const { storeName } = await getSettings();
  return (
    <div className="min-h-dvh">
      <header className="border-b border-line bg-surface">
        <div className="container-page grid h-16 grid-cols-[1fr_auto_1fr] items-center gap-2">
          <Link
            href="/cart"
            className="flex min-h-11 items-center gap-1 justify-self-start body-sm"
          >
            <Icon name="chevron" className="size-4 rotate-90" />
            Back to bag
          </Link>
          <Link
            href="/"
            className="flex min-h-11 items-center font-display text-[1.75rem] leading-none font-semibold tracking-[0.14em]"
          >
            {storeName}
          </Link>
          <p className="flex items-center gap-2 justify-self-end text-right body-sm text-ink-soft">
            <Icon name="shield" className="size-4 text-gold-text max-sm:hidden" />
            Secure COD
          </p>
        </div>
      </header>
      <main>{children}</main>
      <CartSync />
    </div>
  );
}

import Form from 'next/form';
import Link from 'next/link';
import { Icon } from '@/components/ui/icons';
import type { NavItem, NavLink } from '@/lib/navigation';
import { BagLink } from './bag-link';
import { IconLink } from './icon-link';
import { MainNav } from './main-nav';
import { MobileMenu } from './mobile-menu';

const TRACK_ORDER: NavLink = { label: 'Track order', href: '/track-order' };
const WISHLIST: NavLink = { label: 'Wishlist', href: '/account/wishlist' };

/** Wide screens have room to search from any page; others get a link to the search page. */
function HeaderSearch() {
  return (
    <Form action="/search" className="relative mr-1 hidden 2xl:block">
      <Icon
        name="search"
        className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-soft"
      />
      <input
        type="search"
        name="q"
        required
        maxLength={100}
        aria-label="Search the shop"
        placeholder="Search"
        className="h-10 w-40 rounded-full border border-line bg-surface pr-3 pl-10 text-sm transition-[width,border-color] placeholder:text-ink-soft hover:border-ink-muted focus:w-52 focus:border-ink focus:outline-none"
      />
    </Form>
  );
}

export function Header({ storeName, links }: { storeName: string; links: NavItem[] }) {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-canvas/95 backdrop-blur">
      <div className="container-page grid h-16 grid-cols-[1fr_auto_1fr] items-center gap-2 xl:grid-cols-[auto_minmax(0,1fr)_auto] xl:gap-8">
        <div className="-ml-3 flex xl:hidden">
          <MobileMenu links={[...links, TRACK_ORDER, WISHLIST]} />
          <IconLink href="/search" label="Search" icon="search" />
        </div>
        <Link
          href="/"
          className="flex min-h-11 items-center font-display text-[1.75rem] leading-none font-semibold tracking-[0.14em]"
        >
          {storeName}
        </Link>
        <MainNav links={links} />
        <div className="-mr-3 flex items-center justify-end">
          <HeaderSearch />
          <IconLink href="/search" label="Search" icon="search" className="hidden xl:max-2xl:grid" />
          <IconLink {...TRACK_ORDER} icon="truck" className="hidden xl:grid" />
          <IconLink {...WISHLIST} icon="heart" className="hidden xl:grid" />
          <IconLink href="/account" label="Account" icon="user" />
          <BagLink />
        </div>
      </div>
    </header>
  );
}

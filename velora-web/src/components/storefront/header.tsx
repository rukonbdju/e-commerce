import Link from 'next/link';
import type { NavItem, NavLink } from '@/lib/navigation';
import { BagLink } from './bag-link';
import { IconLink } from './icon-link';
import { MainNav } from './main-nav';
import { MobileMenu } from './mobile-menu';

const TRACK_ORDER: NavLink = { label: 'Track order', href: '/track-order' };
const WISHLIST: NavLink = { label: 'Wishlist', href: '/account/wishlist' };

export function Header({ storeName, links }: { storeName: string; links: NavItem[] }) {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-canvas/95 backdrop-blur">
      <div className="container-page grid h-16 grid-cols-[1fr_auto_1fr] items-center gap-2 lg:grid-cols-[auto_1fr_auto] lg:gap-8">
        <div className="-ml-3 flex lg:hidden">
          <MobileMenu links={[...links, TRACK_ORDER, WISHLIST]} />
          <IconLink href="/search" label="Search" icon="search" />
        </div>
        <Link
          href="/"
          className="flex min-h-11 items-center font-display text-2xl font-semibold tracking-[0.12em]"
        >
          {storeName}
        </Link>
        <MainNav links={links} />
        <div className="-mr-3 flex justify-end">
          <IconLink href="/search" label="Search" icon="search" className="hidden lg:grid" />
          <IconLink {...TRACK_ORDER} icon="truck" className="hidden lg:grid" />
          <IconLink {...WISHLIST} icon="heart" className="hidden lg:grid" />
          <IconLink href="/account" label="Account" icon="user" />
          <BagLink />
        </div>
      </div>
    </header>
  );
}

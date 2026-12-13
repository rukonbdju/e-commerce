import Link from 'next/link';
import { Icon, type IconName } from '@/components/ui/icons';
import { MobileMenu } from './mobile-menu';

export interface NavLink {
  label: string;
  href: string;
}

const TRACK_ORDER: NavLink = { label: 'Track order', href: '/track-order' };
const WISHLIST: NavLink = { label: 'Wishlist', href: '/account/wishlist' };

function IconLink({
  href,
  label,
  icon,
  count = 0,
  className = 'grid',
}: NavLink & { icon: IconName; count?: number; className?: string }) {
  return (
    <Link
      href={href}
      aria-label={count > 0 ? `${label}, ${count} ${count === 1 ? 'item' : 'items'}` : label}
      className={`relative size-11 place-items-center hover:text-gold-text ${className}`}
    >
      <Icon name={icon} />
      {count > 0 && (
        <span className="absolute top-1 right-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-ink px-1 text-[0.625rem] font-medium text-canvas tabular-nums">
          {count}
        </span>
      )}
    </Link>
  );
}

export function Header({
  storeName,
  links,
  bagCount,
}: {
  storeName: string;
  links: NavLink[];
  bagCount?: number;
}) {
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
        <nav aria-label="Main" className="hidden lg:block">
          <ul className="flex justify-center gap-6">
            {links.map(({ label, href }) => (
              <li key={href}>
                <Link
                  href={href}
                  className="flex min-h-11 items-center label-micro hover:text-gold-text"
                >
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="-mr-3 flex justify-end">
          <IconLink href="/search" label="Search" icon="search" className="hidden lg:grid" />
          <IconLink {...TRACK_ORDER} icon="truck" className="hidden lg:grid" />
          <IconLink {...WISHLIST} icon="heart" className="hidden lg:grid" />
          <IconLink href="/account" label="Account" icon="user" />
          <IconLink href="/cart" label="Bag" icon="bag" count={bagCount} />
        </div>
      </div>
    </header>
  );
}

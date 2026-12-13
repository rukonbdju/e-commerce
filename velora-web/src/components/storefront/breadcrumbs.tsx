import Link from 'next/link';
import type { NavLink } from '@/lib/navigation';

export function Breadcrumbs({ links, current }: { links: NavLink[]; current: string }) {
  return (
    <nav aria-label="Breadcrumb" className="body-sm text-ink-soft">
      <ol className="flex flex-wrap items-center gap-x-2">
        {[{ label: 'Home', href: '/' }, ...links].map(({ label, href }) => (
          <li key={href} className="flex items-center gap-2">
            <Link href={href} className="flex min-h-11 items-center hover:text-gold-text">
              {label}
            </Link>
            <span aria-hidden>/</span>
          </li>
        ))}
        <li aria-current="page" className="text-ink">
          {current}
        </li>
      </ol>
    </nav>
  );
}

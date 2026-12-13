import Link from 'next/link';
import type { NavLink } from '@/lib/navigation';
import { breadcrumbJsonLd } from '@/lib/seo';
import { JsonLd } from './json-ld';

export function Breadcrumbs({ links, current }: { links: NavLink[]; current: string }) {
  const trail = [{ label: 'Home', href: '/' }, ...links];
  return (
    <nav aria-label="Breadcrumb" className="body-sm text-ink-soft">
      <JsonLd data={breadcrumbJsonLd(trail, current)} />
      <ol className="flex flex-wrap items-center gap-x-2">
        {trail.map(({ label, href }) => (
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

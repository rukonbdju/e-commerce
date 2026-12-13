import Link from 'next/link';
import type { NavLink } from '@/lib/navigation';

export function Footer({
  storeName,
  tagline,
  links,
}: {
  storeName: string;
  tagline?: string | null;
  links: NavLink[];
}) {
  return (
    <footer className="mt-16 border-t border-line bg-subtle">
      <div className="container-page py-10 text-center">
        <p className="font-display text-2xl font-semibold tracking-[0.12em]">{storeName}</p>
        {tagline && <p className="mt-1 body-base text-ink-soft">{tagline}</p>}
        <nav aria-label="Footer" className="mt-4">
          <ul className="flex flex-wrap justify-center gap-x-4">
            {links.map(({ label, href }) => (
              <li key={href}>
                <Link
                  href={href}
                  className="flex min-h-11 min-w-11 items-center justify-center body-sm hover:text-gold-text"
                >
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  );
}

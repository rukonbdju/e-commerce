import Link from 'next/link';
import type { ReactNode } from 'react';
import { Icon, type IconName } from '@/components/ui/icons';
import type { NavLink } from '@/lib/navigation';

export interface FooterContact {
  supportPhone?: string | null;
  supportEmail?: string | null;
  storeAddress?: string | null;
}

const LINK =
  'inline-flex min-h-11 items-center body-base text-canvas/75 hover:text-canvas md:min-h-9';

function LinkColumn({ title, links }: { title: string; links: NavLink[] }) {
  if (links.length === 0) return null;
  return (
    <div>
      <h2 className="label-micro text-gold">{title}</h2>
      <ul className="mt-3">
        {links.map(({ label, href }) => (
          <li key={href}>
            <Link href={href} className={LINK}>
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ContactLine({ icon, children }: { icon: IconName; children: ReactNode }) {
  return (
    <li className="flex items-center gap-3">
      <Icon name={icon} className="size-4 text-gold" />
      {children}
    </li>
  );
}

export function Footer({
  storeName,
  tagline,
  shopLinks = [],
  links,
  contact: { supportPhone, supportEmail, storeAddress } = {},
}: {
  storeName: string;
  tagline?: string | null;
  /** The main menu, again. */
  shopLinks?: NavLink[];
  links: NavLink[];
  contact?: FooterContact;
}) {
  return (
    <footer className="mt-20 bg-ink text-canvas [&_:focus-visible]:outline-gold">
      <div className="container-page grid gap-x-8 gap-y-10 py-14 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1.5fr]">
        <div className="max-w-xs">
          <p className="font-display text-3xl font-semibold tracking-[0.14em]">{storeName}</p>
          {tagline && <p className="mt-2 body-base text-canvas/75">{tagline}</p>}
          <p className="mt-6 inline-flex items-center gap-2.5 rounded-full border border-canvas/20 px-4 py-2 text-sm">
            <Icon name="cash" className="text-gold" />
            Cash on Delivery
          </p>
        </div>
        <nav aria-label="Footer" className="grid grid-cols-2 gap-8 sm:col-span-1 lg:col-span-2">
          <LinkColumn title="Shop" links={shopLinks} />
          <LinkColumn title="Help" links={links} />
        </nav>
        <div>
          <h2 className="label-micro text-gold">Talk to us</h2>
          <ul className="mt-3">
            {supportPhone && (
              <ContactLine icon="phone">
                <a href={`tel:${supportPhone}`} className={LINK}>
                  {supportPhone}
                </a>
              </ContactLine>
            )}
            {supportEmail && (
              <ContactLine icon="mail">
                <a href={`mailto:${supportEmail}`} className={`${LINK} break-all`}>
                  {supportEmail}
                </a>
              </ContactLine>
            )}
            {storeAddress && (
              <ContactLine icon="pin">
                <span className="body-base text-canvas/75">{storeAddress}</span>
              </ContactLine>
            )}
          </ul>
        </div>
      </div>
      <div className="border-t border-canvas/15">
        <p className="container-page py-5 text-xs text-canvas/65">
          {storeName} · Delivering all over Bangladesh. All prices are in taka and include VAT.
        </p>
      </div>
    </footer>
  );
}

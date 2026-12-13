'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Drawer } from '@/components/ui/drawer';
import { Icon } from '@/components/ui/icons';
import type { NavLink } from './header';

export function MobileMenu({ links }: { links: NavLink[] }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <>
      <button
        type="button"
        aria-label="Open menu"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className="grid size-11 place-items-center"
      >
        <Icon name="menu" />
      </button>
      {open && (
        <Drawer title="Menu" side="left" onClose={close}>
          <nav aria-label="Main">
            <ul className="divide-y divide-line">
              {links.map(({ label, href }) => (
                <li key={href}>
                  <Link href={href} onClick={close} className="flex min-h-12 items-center">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </Drawer>
      )}
    </>
  );
}

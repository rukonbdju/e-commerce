'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Drawer } from '@/components/ui/drawer';
import { Icon } from '@/components/ui/icons';
import { Accordion } from '@/components/ui/accordion';
import type { NavItem, NavLink } from '@/lib/navigation';

export function MobileMenu({ links }: { links: NavItem[] }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const menuLink = ({ label, href }: NavLink) => (
    <Link href={href} onClick={close} className="flex min-h-12 items-center">
      {label}
    </Link>
  );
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
              {links.map(({ label, href, allLabel = `All ${label}`, sections = [] }) =>
                sections.length === 0 ? (
                  <li key={href}>{menuLink({ label, href })}</li>
                ) : (
                  <li key={href}>
                    <Accordion title={label}>
                      <ul>
                        <li>{menuLink({ label: allLabel, href })}</li>
                        {sections.map((section) => (
                          <li key={section.href}>
                            {menuLink(section)}
                            {section.links.length > 0 && (
                              <ul className="border-l border-line pl-4">
                                {section.links.map((link) => (
                                  <li key={link.href}>{menuLink(link)}</li>
                                ))}
                              </ul>
                            )}
                          </li>
                        ))}
                      </ul>
                    </Accordion>
                  </li>
                ),
              )}
            </ul>
          </nav>
        </Drawer>
      )}
    </>
  );
}

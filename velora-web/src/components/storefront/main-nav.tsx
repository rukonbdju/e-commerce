'use client';

import Link from 'next/link';
import { useId, useRef, useState } from 'react';
import { Icon } from '@/components/ui/icons';
import type { NavItem } from '@/lib/navigation';

const LINK = 'flex min-h-11 items-center hover:text-gold-text';

/** A menu link whose panel opens on hover, or with the button next to it. */
function PanelItem({ item: { label, href, sections = [] } }: { item: NavItem }) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const hovered = useRef(false);
  const panelId = useId();
  const close = () => setOpen(false);

  function hover(pointerType: string, inside: boolean) {
    if (pointerType !== 'mouse') return;
    hovered.current = inside;
    setOpen(inside);
  }

  return (
    <li
      className="flex h-16 items-center"
      onPointerEnter={({ pointerType }) => hover(pointerType, true)}
      onPointerLeave={({ pointerType }) => hover(pointerType, false)}
      onKeyDown={({ key }) => {
        if (key !== 'Escape' || !open) return;
        close();
        button.current?.focus();
      }}
      onBlur={({ currentTarget, relatedTarget }) => {
        if (relatedTarget && !currentTarget.contains(relatedTarget)) close();
      }}
    >
      <Link href={href} onClick={close} className={`${LINK} label-micro`}>
        {label}
      </Link>
      <button
        ref={button}
        type="button"
        aria-label={`${label} menu`}
        aria-expanded={open}
        aria-controls={panelId}
        // With a mouse the panel is already open, and a click should not close it.
        onClick={({ detail }) => setOpen((detail > 0 && hovered.current) || !open)}
        className="grid h-11 w-6 place-items-center"
      >
        <Icon
          name="chevron"
          className={`size-3 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>
      <div
        id={panelId}
        hidden={!open}
        className="absolute inset-x-0 top-full border-b border-line bg-canvas shadow-lg"
      >
        <div className="container-page grid grid-cols-3 gap-8 py-8">
          {sections.map((section) => (
            <div key={section.href}>
              <Link href={section.href} onClick={close} className={`${LINK} heading-sm`}>
                {section.label}
              </Link>
              <ul>
                {section.links.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} onClick={close} className={`${LINK} body-base`}>
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </li>
  );
}

/** The desktop menu. Phones and tablets use `MobileMenu`. */
export function MainNav({ links }: { links: NavItem[] }) {
  return (
    <nav aria-label="Main" className="hidden lg:block">
      <ul className="flex items-center justify-center gap-5">
        {links.map((item) =>
          item.sections?.length ? (
            <PanelItem key={item.href} item={item} />
          ) : (
            <li key={item.href}>
              <Link href={item.href} className={`${LINK} label-micro`}>
                {item.label}
              </Link>
            </li>
          ),
        )}
      </ul>
    </nav>
  );
}

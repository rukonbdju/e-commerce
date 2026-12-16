'use client';

import Link from 'next/link';
import { useId, useRef, useState } from 'react';
import { Icon } from '@/components/ui/icons';
import type { NavItem } from '@/lib/navigation';

const LINK = 'flex min-h-11 items-center transition-colors hover:text-gold-text';

/** Top level links, with a gold line that grows under them. */
const TOP_LINK = `${LINK} relative label-micro after:absolute after:inset-x-0 after:bottom-2 after:h-px after:origin-left after:scale-x-0 after:bg-gold-dark after:transition-transform hover:after:scale-x-100`;

/** A menu link whose panel opens on hover, or with the button next to it. */
function PanelItem({
  item: { label, href, allLabel = `Shop all ${label}`, sections = [] },
}: {
  item: NavItem;
}) {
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
      <Link href={href} onClick={close} className={TOP_LINK}>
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
        className="absolute inset-x-0 top-full border-b border-line bg-surface shadow-[0_24px_40px_-24px_rgb(26_26_26/0.25)]"
      >
        <div className="container-page grid grid-cols-4 gap-8 py-10">
          <div className="border-r border-line pr-8">
            <p className="heading-md">{label}</p>
            <Link
              href={href}
              onClick={close}
              className={`${LINK} mt-2 gap-2 text-sm underline underline-offset-4`}
            >
              {allLabel}
              <Icon name="arrow" className="size-4" />
            </Link>
          </div>
          <div className="col-span-3 grid grid-cols-3 content-start gap-x-8 gap-y-6">
            {sections.map((section) => (
              <div key={section.href}>
                <Link href={section.href} onClick={close} className={`${LINK} label-micro`}>
                  {section.label}
                </Link>
                <ul>
                  {section.links.map((link) => (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        onClick={close}
                        className={`${LINK} min-h-9! body-base text-ink-soft`}
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </div>
    </li>
  );
}

/** The desktop menu. Narrower screens have no room for it and use `MobileMenu`. */
export function MainNav({ links }: { links: NavItem[] }) {
  return (
    <nav aria-label="Main" className="hidden xl:block">
      <ul className="flex items-center justify-center gap-5 2xl:gap-7">
        {links.map((item) =>
          item.sections?.length ? (
            <PanelItem key={item.href} item={item} />
          ) : (
            <li key={item.href}>
              <Link href={item.href} className={TOP_LINK}>
                {item.label}
              </Link>
            </li>
          ),
        )}
      </ul>
    </nav>
  );
}

import type { ReactNode } from 'react';
import { Icon } from './icons';

export function Accordion({
  title,
  defaultOpen,
  children,
}: {
  title: string;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  return (
    <details open={defaultOpen} className="group border-b border-line">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 text-sm font-medium [&::-webkit-details-marker]:hidden">
        {title}
        <Icon name="plus" className="size-4 transition-transform group-open:rotate-45" />
      </summary>
      <div className="pb-5 body-base text-ink-soft">{children}</div>
    </details>
  );
}

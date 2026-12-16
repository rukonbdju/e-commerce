import type { ReactNode } from 'react';
import { Icon, type IconName } from './icons';

export function EmptyState({
  icon,
  title,
  children,
  action,
}: {
  icon: IconName;
  title: string;
  /** One line of guidance. */
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center px-4 py-16 text-center">
      <span className="mb-5 grid size-18 place-items-center rounded-full bg-subtle text-gold-text">
        <Icon name={icon} strokeWidth={1.25} className="size-8" />
      </span>
      <h2 className="heading-sm">{title}</h2>
      {children && <p className="mt-1.5 max-w-md body-base text-ink-soft">{children}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

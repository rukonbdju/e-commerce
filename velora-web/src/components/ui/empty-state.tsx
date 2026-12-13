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
    <div className="flex flex-col items-center px-4 py-12 text-center">
      <Icon name={icon} strokeWidth={1} className="mb-4 size-10 text-ink-muted" />
      <h2 className="heading-sm">{title}</h2>
      {children && <p className="mt-1 body-base text-ink-soft">{children}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

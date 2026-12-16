import type { ReactNode } from 'react';

const TONES = {
  neutral: 'bg-subtle text-ink-soft',
  info: 'bg-info/10 text-info',
  accent: 'bg-gold/25 text-[#6b5232]',
  success: 'bg-success/10 text-success',
  warning: 'bg-warning/10 text-warning-text',
  danger: 'bg-danger/10 text-danger',
};

export function Badge({
  tone = 'neutral',
  dot = false,
  children,
}: {
  tone?: keyof typeof TONES;
  /** For the state of something, such as an order. */
  dot?: boolean;
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs leading-none font-medium whitespace-nowrap ${TONES[tone]}`}
    >
      {dot && <span aria-hidden className="size-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}

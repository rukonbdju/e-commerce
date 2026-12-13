import type { ReactNode } from 'react';

const TONES = {
  neutral: 'bg-subtle text-ink-soft',
  success: 'bg-success/10 text-success',
  warning: 'bg-warning/10 text-warning-text',
  danger: 'bg-danger/10 text-danger',
};

export function Badge({
  tone = 'neutral',
  children,
}: {
  tone?: keyof typeof TONES;
  children: ReactNode;
}) {
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${TONES[tone]}`}>
      {children}
    </span>
  );
}

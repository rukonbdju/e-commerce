import type { ReactNode } from 'react';

const TONES = {
  neutral: 'bg-subtle text-ink-soft',
  success: 'bg-success/10 text-success',
  warning: 'bg-warning/10 text-[#8f5309]', // the warning color is too light on its own tint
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
    <span className={`inline-block rounded px-2 py-0.5 text-xs font-medium ${TONES[tone]}`}>
      {children}
    </span>
  );
}

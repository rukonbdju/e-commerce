import type { ComponentProps } from 'react';

const VARIANTS = {
  primary: 'bg-ink text-white hover:bg-ink/85',
  secondary: 'border border-line bg-surface hover:bg-subtle',
  danger: 'border border-line bg-surface text-danger hover:bg-danger/5',
  icon: 'min-w-9 text-lg hover:text-gold-dark',
  link: 'px-1 underline underline-offset-4 hover:text-gold-dark',
};

export const buttonClass = (variant: keyof typeof VARIANTS = 'primary') =>
  `inline-flex min-h-11 items-center justify-center gap-2 rounded px-4 text-sm font-medium whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-50 md:min-h-9 ${VARIANTS[variant]}`;

export function Button({
  variant,
  className = '',
  type = 'button',
  ...props
}: ComponentProps<'button'> & { variant?: keyof typeof VARIANTS }) {
  return <button type={type} className={`${buttonClass(variant)} ${className}`} {...props} />;
}

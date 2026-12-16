import type { ComponentProps, MouseEvent } from 'react';

const VARIANTS = {
  primary: 'bg-ink text-canvas not-disabled:hover:bg-[#333333] not-disabled:active:bg-black',
  secondary: 'border border-ink not-disabled:hover:bg-ink not-disabled:hover:text-canvas',
  danger: 'bg-danger text-white not-disabled:hover:bg-danger/90',
  /** Quiet, for actions that repeat in every row. */
  ghost: 'text-ink-soft not-disabled:hover:bg-subtle not-disabled:hover:text-ink',
  icon: 'text-lg not-disabled:hover:text-gold-text',
  link: 'underline underline-offset-4 not-disabled:hover:text-gold-text',
};

const SIZES = {
  /** Compact, for the admin pages. */
  sm: 'min-h-11 text-sm font-medium md:min-h-9',
  md: 'min-h-12 label-micro tracking-[0.1em]',
};

const PADDING = {
  sm: {
    primary: 'px-4',
    secondary: 'px-4',
    danger: 'px-4',
    ghost: 'px-3',
    icon: 'min-w-9 px-4',
    link: 'px-1',
  },
  md: {
    primary: 'px-7',
    secondary: 'px-7',
    danger: 'px-7',
    ghost: 'px-4',
    icon: 'min-w-11',
    link: 'px-1',
  },
};

interface ButtonStyle {
  variant?: keyof typeof VARIANTS;
  size?: keyof typeof SIZES;
}

/** Also for links that look like buttons. */
export const buttonClass = ({ variant = 'primary', size = 'sm' }: ButtonStyle = {}) =>
  `inline-flex items-center justify-center gap-2 rounded-sm whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-40 aria-busy:cursor-progress ${SIZES[size]} ${PADDING[size][variant]} ${VARIANTS[variant]}`;

const ignoreClick = (event: MouseEvent) => event.preventDefault();

export function Button({
  variant,
  size,
  loading,
  className = '',
  type = 'button',
  onClick,
  children,
  ...props
}: ComponentProps<'button'> &
  ButtonStyle & {
    /** Pass `false`, not nothing, when idle: that reserves the width of "Processing...". */
    loading?: boolean;
  }) {
  return (
    <button
      type={type}
      className={`${buttonClass({ variant, size })} ${className}`}
      // Not `disabled`, which would drop keyboard focus.
      aria-busy={loading || undefined}
      aria-disabled={loading || undefined}
      onClick={loading ? ignoreClick : onClick}
      {...props}
    >
      {loading === undefined ? (
        children
      ) : (
        <span className="grid place-items-center *:col-start-1 *:row-start-1">
          <span
            aria-hidden={loading}
            className={`inline-flex items-center gap-2 ${loading ? 'invisible' : ''}`}
          >
            {children}
          </span>
          <span
            aria-hidden={!loading}
            className={`inline-flex items-center gap-2 ${loading ? '' : 'invisible'}`}
          >
            <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
            Processing...
          </span>
        </span>
      )}
    </button>
  );
}

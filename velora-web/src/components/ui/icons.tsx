import type { ComponentProps } from 'react';

const PATHS = {
  bag: 'M5 8h14l1 13H4L5 8Zm4 3V7a3 3 0 0 1 6 0v4',
  check: 'M5 12.5 10 17 19 7',
  chevron: 'm6 9 6 6 6-6',
  close: 'M5 5l14 14M19 5 5 19',
  heart: 'M12 20C5 15 3 12 3 9a4.5 4.5 0 0 1 9-1 4.5 4.5 0 0 1 9 1c0 3-2 6-9 11Z',
  menu: 'M3 6h18M3 12h18M3 18h18',
  filter: 'M3 7h10M17 7h4M3 17h4M11 17h10M15 4.5v5M9 14.5v5',
  plus: 'M12 5v14M5 12h14',
  return: 'M4 4v6h6M4.5 10A8 8 0 1 1 4 14',
  search: 'M10 17a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm5-2 6 6',
  truck:
    'M4 17H2V6h12v11H9M14 10h4l4 4v3h-2M14 17h1M6.5 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm11 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-8 9c0-4 4-6 8-6s8 2 8 6',
};

export type IconName = keyof typeof PATHS;

/** A decorative line icon; name the button or link around it. */
export function Icon({
  name,
  className = 'size-5',
  ...props
}: ComponentProps<'svg'> & { name: IconName }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={`shrink-0 ${className}`}
      {...props}
    >
      <path d={PATHS[name]} />
    </svg>
  );
}

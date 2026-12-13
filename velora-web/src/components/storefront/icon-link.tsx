import Link from 'next/link';
import { Icon, type IconName } from '@/components/ui/icons';
import type { NavLink } from '@/lib/navigation';

/** A header icon, with an optional number on it. */
export function IconLink({
  href,
  label,
  icon,
  count = 0,
  className = 'grid',
}: NavLink & { icon: IconName; count?: number; className?: string }) {
  return (
    <Link
      href={href}
      aria-label={count > 0 ? `${label}, ${count} ${count === 1 ? 'item' : 'items'}` : label}
      className={`relative size-11 place-items-center hover:text-gold-text ${className}`}
    >
      <Icon name={icon} />
      {count > 0 && (
        <span className="absolute top-1 right-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-ink px-1 text-[0.625rem] font-medium text-canvas tabular-nums">
          {count}
        </span>
      )}
    </Link>
  );
}

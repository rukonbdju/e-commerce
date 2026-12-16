import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';
import type { ApiError } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Icon, type IconName } from '@/components/ui/icons';
import { Skeleton } from '@/components/ui/skeleton';

export function PageHeader({
  title,
  description,
  children,
}: {
  title: string;
  /** One line on what the page is for. */
  description?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {description && <p className="mt-1 text-sm text-ink-soft">{description}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

export function Card({ className = '', ...props }: ComponentProps<'section'>) {
  return (
    <section
      className={`rounded-lg border border-line bg-surface p-4 shadow-xs md:p-5 ${className}`}
      {...props}
    />
  );
}

const ICON_TONES = {
  neutral: 'bg-subtle text-ink-soft',
  success: 'bg-success/10 text-success',
  warning: 'bg-warning/10 text-warning-text',
  danger: 'bg-danger/10 text-danger',
};

/** One headline figure, perhaps linked to what is behind it. */
export function StatCard({
  label,
  value,
  note,
  href,
  icon,
  tone = 'neutral',
}: {
  label: string;
  value: ReactNode;
  note?: ReactNode;
  href?: string;
  icon?: IconName;
  /** Colors the icon, for a figure that asks for action. */
  tone?: keyof typeof ICON_TONES;
}) {
  const content = (
    <>
      <p
        className={`flex min-h-9 items-center text-sm font-medium text-ink-soft ${icon ? 'pr-12' : ''}`}
      >
        {label}
      </p>
      {icon && (
        <span
          className={`absolute top-4 right-4 grid size-9 place-items-center rounded-sm md:top-5 md:right-5 ${ICON_TONES[tone]}`}
        >
          <Icon name={icon} className="size-4.5" />
        </span>
      )}
      <p className="mt-1 text-[1.75rem] leading-tight font-semibold tracking-tight">{value}</p>
      {note && <p className="mt-1 text-xs text-ink-soft">{note}</p>}
    </>
  );
  const style = 'relative block rounded-lg border border-line bg-surface p-4 shadow-xs md:p-5';
  return href ? (
    <Link href={href} className={`${style} transition hover:border-ink-muted hover:shadow-md`}>
      {content}
    </Link>
  ) : (
    <div className={style}>{content}</div>
  );
}

export function ErrorMessage({ error, onRetry }: { error: ApiError | null; onRetry?: () => void }) {
  if (!error) return null;
  return (
    <div
      role="alert"
      className="my-3 flex flex-wrap items-center justify-between gap-3 rounded border border-danger/30 bg-danger/5 px-4 py-2.5 text-sm text-danger"
    >
      <span className="flex items-center gap-2.5">
        <Icon name="alert" className="size-4" />
        {error.message}
      </span>
      {onRetry && (
        <Button variant="secondary" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

/** Stands in for cards or a table. */
export function Loading() {
  return (
    <div role="status" className="space-y-3 rounded-lg border border-line bg-surface p-5">
      <span className="sr-only">Loading…</span>
      <Skeleton className="h-5 w-1/3" />
      <Skeleton className="h-10" />
      <Skeleton className="h-10" />
      <Skeleton className="h-10" />
      <Skeleton className="h-10 w-2/3" />
    </div>
  );
}

/** Shows the list once loaded, or why there is nothing to show. */
export function ListState({
  list: { data, error, loading, reload },
  empty,
  children,
}: {
  list: {
    data: readonly unknown[] | undefined;
    error: ApiError | undefined;
    loading: boolean;
    reload: () => void;
  };
  empty: string;
  children: ReactNode;
}) {
  return (
    <div aria-busy={loading}>
      {error && !loading && <ErrorMessage error={error} onRetry={reload} />}
      {!data && loading && <Loading />}
      {data?.length === 0 && (
        <div className="rounded-lg border border-dashed border-line bg-surface px-4 py-14 text-center">
          <Icon name="box" strokeWidth={1.25} className="mx-auto size-9 text-ink-muted" />
          <p className="mt-3 text-sm text-ink-soft">{empty}</p>
        </div>
      )}
      {data && data.length > 0 && <div className={loading ? 'opacity-60' : ''}>{children}</div>}
    </div>
  );
}

export function Table({
  label,
  dense = false,
  hideOnPhones = '',
  head,
  children,
}: {
  label: string;
  /** Fits more columns. */
  dense?: boolean;
  /** Classes that hide the less important columns, by number. */
  hideOnPhones?: string;
  head: ReactNode[];
  children: ReactNode;
}) {
  return (
    <div className="relative overflow-x-auto rounded-lg border border-line bg-surface shadow-xs">
      <table
        aria-label={label}
        className={`w-full text-sm ${hideOnPhones} ${dense ? '[&_td]:px-1.5 [&_th]:px-1.5' : '[&_td]:px-2 [&_th]:px-2 md:[&_td]:px-3 md:[&_td:first-child]:pl-5 md:[&_td:last-child]:pr-5 md:[&_th]:px-3 md:[&_th:first-child]:pl-5 md:[&_th:last-child]:pr-5'}`}
      >
        <thead className="border-b border-line bg-subtle/60 text-left text-xs text-ink-soft">
          <tr>
            {head.map((cell, index) => (
              <th key={index} scope="col" className="py-3 font-semibold whitespace-nowrap">
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line [&_td]:py-2.5 [&_tr]:transition-colors [&_tr:hover]:bg-subtle/40">
          {children}
        </tbody>
      </table>
    </div>
  );
}

export function Swatch({ hexCode }: { hexCode: string }) {
  return (
    <span
      aria-hidden
      className="inline-block size-4 shrink-0 rounded-full border border-line"
      style={{ backgroundColor: hexCode }}
    />
  );
}

export function Progress({ percent, label }: { percent: number; label: string }) {
  return (
    <progress aria-label={label} max={100} value={percent} className="h-2 w-full accent-ink" />
  );
}

import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';
import type { ApiError } from '@/lib/api-client';
import { Button } from '@/components/ui/button';

export function PageHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-2xl font-semibold">{title}</h1>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

export function Card({ className = '', ...props }: ComponentProps<'section'>) {
  return (
    <section className={`rounded-lg border border-line bg-surface p-4 ${className}`} {...props} />
  );
}

/** One headline figure, perhaps linked to what is behind it. */
export function StatCard({
  label,
  value,
  note,
  href,
}: {
  label: string;
  value: ReactNode;
  note?: ReactNode;
  href?: string;
}) {
  const content = (
    <>
      <p className="text-sm text-ink-soft">{label}</p>
      <p className="mt-1 text-2xl font-semibold">{value}</p>
      {note && <p className="mt-1 text-xs text-ink-soft">{note}</p>}
    </>
  );
  const style = 'block rounded-lg border border-line bg-surface p-4';
  return href ? (
    <Link href={href} className={`${style} transition-colors hover:border-ink`}>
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
      className="my-3 flex flex-wrap items-center justify-between gap-3 rounded border border-danger/30 bg-danger/5 px-3 py-2 text-sm text-danger"
    >
      {error.message}
      {onRetry && (
        <Button variant="secondary" onClick={onRetry}>
          Try again
        </Button>
      )}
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
      {!data && loading && <p className="py-10 text-center text-sm text-ink-soft">Loading…</p>}
      {data?.length === 0 && <p className="py-10 text-center text-sm text-ink-soft">{empty}</p>}
      {data && data.length > 0 && <div className={loading ? 'opacity-60' : ''}>{children}</div>}
    </div>
  );
}

export function Table({
  label,
  dense = false,
  head,
  children,
}: {
  label: string;
  /** Fits more columns. */
  dense?: boolean;
  head: ReactNode[];
  children: ReactNode;
}) {
  return (
    <div className="relative overflow-x-auto rounded-lg border border-line bg-surface">
      <table
        aria-label={label}
        className={`w-full text-sm ${dense ? '[&_td]:px-1.5 [&_th]:px-1.5' : '[&_td]:px-3 [&_th]:px-3'}`}
      >
        <thead className="bg-subtle text-left text-xs text-ink-soft">
          <tr>
            {head.map((cell, index) => (
              <th key={index} scope="col" className="py-2 font-medium whitespace-nowrap">
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line [&_td]:py-2">{children}</tbody>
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

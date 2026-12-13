import type { PageMeta } from '@/lib/api-client';
import { Button } from './button';

export function Pagination({
  meta: { page, total, totalPages },
  onChange,
}: {
  meta: PageMeta;
  onChange: (page: number) => void;
}) {
  return (
    <nav aria-label="Pages" className="mt-4 flex items-center justify-between gap-4 text-sm">
      <span className="text-ink-soft">
        {total} {total === 1 ? 'result' : 'results'}
        {totalPages > 1 && `, page ${page} of ${totalPages}`}
      </span>
      {(totalPages > 1 || page > 1) && (
        <span className="flex gap-2">
          <Button variant="secondary" disabled={page <= 1} onClick={() => onChange(page - 1)}>
            Previous
          </Button>
          <Button
            variant="secondary"
            disabled={page >= totalPages}
            onClick={() => onChange(page + 1)}
          >
            Next
          </Button>
        </span>
      )}
    </nav>
  );
}

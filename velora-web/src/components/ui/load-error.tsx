import type { ApiError } from '@/lib/api-client';
import { Button } from './button';
import { FormError } from './form-error';

/** Stands in for content that could not be loaded. */
export function LoadError({
  error,
  onRetry,
}: {
  error: ApiError | undefined;
  onRetry: () => void;
}) {
  return (
    <div className="space-y-3">
      <FormError error={error} />
      <Button variant="secondary" size="md" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}

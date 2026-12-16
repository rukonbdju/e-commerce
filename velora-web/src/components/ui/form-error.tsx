import type { ApiError } from '@/lib/api-client';
import { Icon } from './icons';

/** Why the API refused a form. The fields show their own messages as well. */
export function FormError({ error }: { error: ApiError | null | undefined }) {
  if (!error) return null;
  return (
    <p
      role="alert"
      className="flex items-center gap-2.5 rounded-sm border border-danger/25 bg-danger/5 px-3.5 py-2.5 text-sm text-danger"
    >
      <Icon name="alert" className="size-4" />
      {error.status === 429
        ? 'Too many attempts. Please wait 15 minutes and try again.'
        : error.message}
    </p>
  );
}

import type { ApiError } from '@/lib/api-client';

/** Why the API refused a form. The fields show their own messages as well. */
export function FormError({ error }: { error: ApiError | null | undefined }) {
  if (!error) return null;
  return (
    <p role="alert" className="text-sm text-danger">
      {error.status === 429
        ? 'Too many attempts. Please wait 15 minutes and try again.'
        : error.message}
    </p>
  );
}

import Link from 'next/link';
import { buttonClass } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';

export function NotFoundMessage() {
  return (
    <div className="container-page py-12">
      <h1 className="sr-only">Page not found</h1>
      <EmptyState
        icon="search"
        title="We can't find this page"
        action={
          <Link href="/" className={buttonClass({ size: 'md' })}>
            Return home
          </Link>
        }
      >
        It may have moved, or the product may no longer be available.
      </EmptyState>
    </div>
  );
}

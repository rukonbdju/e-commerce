'use client';

import Link from 'next/link';
import { Button, buttonClass } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';

export default function StorefrontError({ retry }: { retry: () => void }) {
  return (
    <div className="container-page py-12">
      <EmptyState
        icon="return"
        title="Something went wrong"
        action={
          <div className="flex flex-wrap justify-center gap-3">
            <Button size="md" onClick={() => retry()}>
              Try again
            </Button>
            <Link href="/" className={buttonClass({ variant: 'secondary', size: 'md' })}>
              Return home
            </Link>
          </div>
        }
      >
        We could not load this page. Please try again in a moment.
      </EmptyState>
    </div>
  );
}

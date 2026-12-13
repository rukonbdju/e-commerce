import { Skeleton } from '@/components/ui/skeleton';

/** The size of a `ProductCard` with a one-line title. */
export function ProductCardSkeleton() {
  return (
    <div>
      <Skeleton className="aspect-3/4" />
      <div className="mt-3 space-y-1.5">
        <Skeleton className="h-5 w-4/5" />
        <Skeleton className="h-4 w-1/3" />
        <Skeleton className="h-3 w-1/4" />
      </div>
    </div>
  );
}

/** A loading placeholder. Give it the size of what it stands for, so the page does not jump. */
export function Skeleton({ className = '' }: { className?: string }) {
  return <div aria-hidden className={`animate-pulse rounded-sm bg-skeleton ${className}`} />;
}

'use client';

import { Icon } from '@/components/ui/icons';

export function WishlistButton({
  productName,
  wishlisted,
  onToggle,
}: {
  productName: string;
  wishlisted: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      // The pressed state says whether it is on the list, so the label stays the same.
      aria-label={`Add ${productName} to wishlist`}
      aria-pressed={wishlisted}
      onClick={onToggle}
      className="group/heart grid size-11 place-items-center"
    >
      <span className="grid size-9 place-items-center rounded-full bg-surface/80 group-hover/heart:bg-surface">
        <Icon name="heart" className="size-5 group-aria-pressed/heart:fill-ink" />
      </span>
    </button>
  );
}

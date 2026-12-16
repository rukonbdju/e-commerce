import { formatBDT } from '@/lib/formatters';

export function AnnouncementBar({
  freeDeliveryThreshold,
}: {
  freeDeliveryThreshold: number | null;
}) {
  return (
    <p className="flex min-h-9 items-center justify-center bg-ink px-4 py-1 text-center text-[0.6875rem] sm:text-xs sm:tracking-wide text-canvas">
      Cash on Delivery<span className="max-sm:hidden">&nbsp;Available</span>&nbsp;Nationwide
      {freeDeliveryThreshold !== null &&
        ` · Free Delivery on Orders Over ${formatBDT(freeDeliveryThreshold)}`}
    </p>
  );
}

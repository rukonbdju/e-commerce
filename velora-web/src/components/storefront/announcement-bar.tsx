import { formatBDT } from '@/lib/formatters';

export function AnnouncementBar({
  freeDeliveryThreshold,
}: {
  freeDeliveryThreshold: number | null;
}) {
  return (
    <p className="flex min-h-8 items-center justify-center bg-ink px-4 py-1 text-center text-xs text-canvas">
      Cash on Delivery Available Nationwide
      {freeDeliveryThreshold !== null &&
        ` · Free Delivery on Orders Over ${formatBDT(freeDeliveryThreshold)}`}
    </p>
  );
}

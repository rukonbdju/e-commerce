import type { ComponentProps } from 'react';
import { formatEnum } from '@/lib/formatters';
import type { OrderStatus } from '@/types/order';
import { Badge } from './badge';

const TONES: Record<OrderStatus, ComponentProps<typeof Badge>['tone']> = {
  PENDING: 'warning',
  CONFIRMED: 'info',
  PROCESSING: 'accent',
  SHIPPED: 'info',
  DELIVERED: 'success',
  CANCELLED: 'danger',
  RETURNED: 'danger',
  FAILED_DELIVERY: 'danger',
};

export function OrderBadge({ status }: { status: OrderStatus }) {
  return (
    <Badge tone={TONES[status]} dot>
      {formatEnum(status)}
    </Badge>
  );
}

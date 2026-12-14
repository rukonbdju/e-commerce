import type { MovementType } from '../../database/models/inventory-movement.model';
import type { OrderStatus } from '../../database/models/order.model';

const NEXT_STATUSES: Record<OrderStatus, readonly OrderStatus[]> = {
  PENDING: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['PROCESSING', 'CANCELLED'],
  PROCESSING: ['SHIPPED', 'CANCELLED'],
  SHIPPED: ['DELIVERED', 'FAILED_DELIVERY'],
  DELIVERED: ['RETURNED'],
  CANCELLED: [],
  FAILED_DELIVERY: [],
  RETURNED: [],
};

export const nextStatuses = (status: OrderStatus): readonly OrderStatus[] => NEXT_STATUSES[status];

/** The statuses that put the items back in stock. */
export const RESTORE_MOVEMENTS: Partial<Record<OrderStatus, MovementType>> = {
  CANCELLED: 'ORDER_CANCEL_RESTORE',
  FAILED_DELIVERY: 'ORDER_FAILED_RESTORE',
  RETURNED: 'ORDER_RETURN_RESTORE',
};

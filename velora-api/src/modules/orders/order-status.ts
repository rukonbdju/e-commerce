import { apiError } from '../../common/api-error';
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

/** Says the same whether the order is missing or someone else's. */
export const orderNotFound = () =>
  apiError(404, 'ORDER_NOT_FOUND', 'We could not find this order.');

/** The statuses that put the items back in stock. */
export const RESTORE_MOVEMENTS: Partial<Record<OrderStatus, MovementType>> = {
  CANCELLED: 'ORDER_CANCEL_RESTORE',
  FAILED_DELIVERY: 'ORDER_FAILED_RESTORE',
  RETURNED: 'ORDER_RETURN_RESTORE',
};

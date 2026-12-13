export const ORDER_STATUSES = [
  'PENDING',
  'CONFIRMED',
  'PROCESSING',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
  'RETURNED',
  'FAILED_DELIVERY',
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

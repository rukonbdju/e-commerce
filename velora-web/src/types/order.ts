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

/** What `POST /orders` takes. Leave empty optional fields out. */
export interface OrderRequest {
  recipientName: string;
  phone: string;
  email?: string;
  division: string;
  district: string;
  area: string;
  streetAddress: string;
  postalCode?: string;
  couponCode?: string;
  customerNote?: string;
  paymentMethod: 'COD';
}

export interface OrderTotals {
  subtotal: number;
  discountAmount: number;
  deliveryCharge: number;
  totalPayable: number;
}

/** What `POST /orders/preview` returns. */
export interface OrderQuote extends OrderTotals {
  itemsCount: number;
  couponCode: string | null;
  deliveryZone: { name: string; estimatedDays: string | null };
}

/** What `POST /orders` returns. */
export interface PlacedOrder extends OrderTotals {
  id: number;
  orderNumber: string;
  status: OrderStatus;
  paymentMethod: 'COD';
  createdAt: string;
}

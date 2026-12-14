import type { StoreSettings } from './storefront';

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

interface CashCollection {
  isCashCollected: boolean;
  /** Null until collected. */
  cashCollectedAmount: number | null;
}

export interface OrderAddress {
  recipientName: string;
  phone: string;
  division: string;
  district: string;
  area: string;
  streetAddress: string;
  postalCode: string | null;
}

/** A row of `GET /admin/orders`. */
export interface OrderListItem extends CashCollection {
  id: number;
  orderNumber: string;
  status: OrderStatus;
  totalPayable: number;
  itemsCount: number;
  createdAt: string;
  address: Pick<OrderAddress, 'recipientName' | 'phone' | 'district' | 'area'>;
}

/** A copy made when the order was placed. */
export interface OrderItem {
  id: number;
  productNameSnapshot: string;
  skuSnapshot: string;
  sizeSnapshot: string;
  colorSnapshot: string;
  imageUrlSnapshot: string | null;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface OrderStatusChange {
  id: number;
  /** Null for a new order. */
  fromStatus: OrderStatus | null;
  toStatus: OrderStatus;
  /** Internal: never show it to the customer. */
  note: string | null;
  createdAt: string;
  /** Null for guests. */
  changedByUser: { id: number; fullName: string; role: 'ADMIN' | 'CUSTOMER' } | null;
}

/** What `GET /admin/orders/:id` returns. */
export interface AdminOrder extends PlacedOrder, CashCollection {
  guestEmail: string | null;
  couponCodeSnapshot: string | null;
  customerNote: string | null;
  courierName: string | null;
  trackingCode: string | null;
  cashCollectedAt: string | null;
  user: { id: number; fullName: string; email: string; phone: string | null } | null;
  deliveryZone: { id: number; name: string; estimatedDays: string | null } | null;
  items: OrderItem[];
  address: OrderAddress;
  history: OrderStatusChange[];
  nextStatuses: OrderStatus[];
  /** Set when the phone of the address is on the blacklist. */
  blacklistedPhone: { id: number; reason: string } | null;
  store: Pick<
    StoreSettings,
    'storeName' | 'logoUrl' | 'supportEmail' | 'supportPhone' | 'storeAddress'
  >;
}

/** A row of `GET /orders`. */
export type CustomerOrderListItem = Pick<
  OrderListItem,
  'id' | 'orderNumber' | 'status' | 'totalPayable' | 'itemsCount' | 'createdAt'
>;

/** What `POST /orders/track` returns: nothing about the person or the address. */
export interface TrackedOrder extends Omit<PlacedOrder, 'id'> {
  courierName: string | null;
  trackingCode: string | null;
  estimatedDays: string | null;
  items: Omit<OrderItem, 'skuSnapshot'>[];
  /** Every status the order has had, oldest first. */
  timeline: { status: OrderStatus; createdAt: string }[];
}

/** What `GET /orders/:id` returns. */
export interface CustomerOrder extends TrackedOrder {
  id: number;
  customerNote: string | null;
  address: OrderAddress;
}

/** What `/account/addresses` returns. */
export interface SavedAddress extends OrderAddress {
  id: number;
  /** Such as "Home". */
  label: string | null;
  isDefault: boolean;
}

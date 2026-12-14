import type { OrderStatus } from './order';

/** `GET /admin/dashboard/overview` */
export interface Overview {
  todayOrders: number;
  pendingOrders: number;
  cashCollectedToday: number;
  cashReceivable: number;
  productsCount: number;
  lowStockVariants: number;
  /** The last 7 days in Dhaka, such as 2026-01-31. Today comes last. */
  days: { day: string; orders: number }[];
}

/** `GET /admin/reports/sales`. Revenue includes the delivery charge. */
export interface SalesReport {
  ordersCount: number;
  statusCounts: Record<OrderStatus, number>;
  grossRevenue: number;
  /** Without cancelled, failed and returned orders. */
  netRevenue: number;
  /** The part of the net revenue that is for delivery. */
  deliveryCharges: number;
  cashCollected: number;
  /** Collected before the order came back. */
  cashOnReturned: number;
  /** Shipped or delivered, but not collected. */
  cashReceivable: number;
  /** `sales` is before coupons and delivery. */
  topProducts: { productId: number | null; name: string; quantity: number; sales: number }[];
  topCategories: {
    categoryId: number;
    name: string;
    parentName: string | null;
    quantity: number;
    sales: number;
  }[];
}

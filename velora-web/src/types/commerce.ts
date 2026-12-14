import type { OrderListItem } from './order';

export interface ZoneDistrict {
  division: string;
  district: string;
  /** Null means the whole district. */
  area: string | null;
}

export interface DeliveryZone {
  id: number;
  name: string;
  chargeBdt: number;
  estimatedDays: string | null;
  /** Covers every district that no zone lists. */
  isDefaultOutside: boolean;
  isActive: boolean;
  districts: ZoneDistrict[];
}

export interface Division {
  name: string;
  districts: string[];
}

export interface Coupon {
  id: number;
  code: string;
  discountType: 'PERCENTAGE' | 'FIXED';
  discountValue: number;
  minOrderValue: number;
  maxDiscountCap: number | null;
  maxUses: number | null;
  usedCount: number;
  startsAt: string;
  expiresAt: string;
  isActive: boolean;
}

/** A row of `GET /admin/customers`. */
export interface Customer {
  id: number;
  fullName: string;
  email: string;
  phone: string | null;
  isActive: boolean;
  createdAt: string;
  ordersCount: number;
  deliveredCount: number;
  /** Parcels that could not be delivered, such as refused ones. */
  failedCount: number;
  /** Whether the phone of the account is on the blacklist. */
  isBlacklisted: boolean;
}

/** What `GET /admin/customers/:id` returns. */
export interface CustomerDetails extends Customer {
  orders: Pick<OrderListItem, 'id' | 'orderNumber' | 'status' | 'totalPayable' | 'createdAt'>[];
}

/** A row of `GET /admin/blacklist`: this phone cannot order. */
export interface BlacklistEntry {
  id: number;
  phone: string;
  reason: string;
  createdAt: string;
}

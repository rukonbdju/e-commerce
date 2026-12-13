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

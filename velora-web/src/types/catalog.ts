// What velora-api's admin endpoints return; dates arrive as ISO strings.

export const GENDERS = ['MEN', 'WOMEN', 'BOYS', 'GIRLS', 'UNISEX'] as const;
export const PRODUCT_TYPES = ['CLOTHING', 'FOOTWEAR', 'ACCESSORY'] as const;
export const PRODUCT_STATUSES = ['DRAFT', 'ACTIVE', 'ARCHIVED'] as const;
export const SIZE_GROUPS = [
  'BABY_APPAREL',
  'KIDS_APPAREL',
  'ADULT_APPAREL',
  'FOOTWEAR',
  'ACCESSORY',
  'ONE_SIZE',
] as const;
export const MANUAL_MOVEMENTS = ['MANUAL_RESTOCK', 'MANUAL_DAMAGED', 'MANUAL_CORRECTION'] as const;
export const MOVEMENT_TYPES = [
  'ORDER_RESERVE',
  'ORDER_CANCEL_RESTORE',
  'ORDER_RETURN_RESTORE',
  'ORDER_FAILED_RESTORE',
  ...MANUAL_MOVEMENTS,
] as const;

export type ProductStatus = (typeof PRODUCT_STATUSES)[number];

export interface Category {
  id: number;
  parentId: number | null;
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  sortOrder: number;
  isActive: boolean;
}

export interface AgeGroup {
  id: number;
  name: string;
  slug: string;
  ageRangeLabel: string | null;
  sortOrder: number;
  isActive: boolean;
}

export interface Size {
  id: number;
  name: string;
  sizeGroup: (typeof SIZE_GROUPS)[number];
  sortOrder: number;
  isActive: boolean;
}

export interface Color {
  id: number;
  name: string;
  hexCode: string;
  isActive: boolean;
}

export interface Brand {
  id: number;
  name: string;
  slug: string;
  isActive: boolean;
}

/** A measurement table with one cell per column in every row. */
export interface SizeGuide {
  columns: string[];
  rows: string[][];
  note?: string;
}

export interface ProductAttribute {
  key: string;
  value: string;
}

export interface ProductImage {
  id: number;
  colorId: number | null;
  url: string;
  altText: string | null;
  sortOrder: number;
  isPrimary: boolean;
}

export interface ProductVariant {
  id: number;
  productId: number;
  sizeId: number;
  colorId: number;
  sku: string;
  price: number;
  salePrice: number | null;
  stockQuantity: number;
  lowStockThreshold: number;
  weightGrams: number | null;
  isActive: boolean;
  size: Size;
  color: Color;
}

export interface Product {
  id: number;
  categoryId: number;
  /** Null for what suits any age. */
  ageGroupId: number | null;
  brandId: number | null;
  name: string;
  slug: string;
  gender: (typeof GENDERS)[number];
  productType: (typeof PRODUCT_TYPES)[number];
  shortDescription: string | null;
  description: string;
  sizeGuide: SizeGuide | null;
  basePrice: number;
  status: ProductStatus;
  isFeatured: boolean;
  metaTitle: string | null;
  metaDescription: string | null;
  attributes: ProductAttribute[];
  images: ProductImage[];
  variants: ProductVariant[];
}

export interface ProductListItem {
  id: number;
  name: string;
  slug: string;
  status: ProductStatus;
  basePrice: number;
  category: { id: number; name: string };
  ageGroup: { id: number; name: string } | null;
  image: ProductImage | null;
  variantCount: number;
  totalStock: number;
}

export interface StockItem extends ProductVariant {
  product: { id: number; name: string; slug: string; status: ProductStatus };
}

export interface InventoryMovement {
  id: number;
  orderId: number | null;
  movementType: (typeof MOVEMENT_TYPES)[number];
  previousStock: number;
  changeAmount: number;
  newStock: number;
  note: string | null;
  createdAt: string;
  variant: {
    id: number;
    sku: string;
    product: { id: number; name: string };
    size: { name: string };
    color: { name: string };
  };
  admin: { id: number; fullName: string } | null;
}

// What velora-api's public endpoints return (velora-api/src/modules/catalog/catalog.service.ts).
import type { Color, ProductImage } from './catalog';

export interface Summary {
  id: number;
  name: string;
  slug: string;
}

export type StorefrontColor = Pick<Color, 'id' | 'name' | 'hexCode'>;

export type StorefrontImage = Omit<ProductImage, 'sortOrder'>;

/** An item of `GET /products`. */
export interface ProductCardData extends Summary {
  category: Summary;
  image: StorefrontImage | null;
  price: number;
  salePrice: number | null;
  /** What the customer pays. */
  effectivePrice: number;
  colors: StorefrontColor[];
  inStock: boolean;
  averageRating: number;
  reviewCount: number;
}

// What velora-api's public endpoints return (velora-api/src/modules/catalog/catalog.service.ts).
import type {
  AgeGroup,
  Category,
  Color,
  Product,
  ProductAttribute,
  ProductImage,
  ProductVariant,
  Size,
} from './catalog';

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
  /** The second image, shown on hover. */
  hoverImage: StorefrontImage | null;
  price: number;
  salePrice: number | null;
  /** What the customer pays. */
  effectivePrice: number;
  colors: StorefrontColor[];
  inStock: boolean;
  averageRating: number;
  reviewCount: number;
}

/** An item of `GET /banners`. */
export interface BannerData {
  id: number;
  /** What the picture says. */
  name: string;
  link: string;
  imageUrl: string;
  /** Drawn for phones; null when there is none. */
  mobileImageUrl: string | null;
}

/** An item of `GET /admin/banners`. */
export interface AdminBanner extends Omit<BannerData, 'imageUrl'> {
  imageUrl: string | null;
  sortOrder: number;
  isActive: boolean;
}

/** `GET /settings/public`. */
export interface StoreSettings {
  storeName: string;
  tagline: string | null;
  logoUrl: string | null;
  supportEmail: string | null;
  supportPhone: string | null;
  storeAddress: string | null;
  maxCodAmount: number;
  maxCodItems: number;
  /** Null when free delivery is off. */
  freeDeliveryThreshold: number | null;
}

/** What `GET /admin/settings` returns. */
export interface AdminSettings extends StoreSettings {
  orderPrefix: string;
}

export interface CategoryNode extends Pick<
  Category,
  'id' | 'name' | 'slug' | 'description' | 'imageUrl'
> {
  children: CategoryNode[];
}

export type AgeGroupSummary = Pick<AgeGroup, 'id' | 'name' | 'slug' | 'ageRangeLabel'>;

/** `GET /categories`. */
export interface Taxonomy {
  categories: CategoryNode[];
  ageGroups: AgeGroupSummary[];
}

export interface SitemapPage {
  slug: string;
  updatedAt: string;
}

/** `GET /seo/sitemap-data`. */
export type SitemapData = Record<'categories' | 'ageGroups' | 'products', SitemapPage[]>;

type Counted<T> = T & { count: number };

/** `GET /products/filters`. */
export interface Facets {
  categories: Counted<Summary>[];
  sizes: Counted<Pick<Size, 'id' | 'name' | 'sizeGroup'>>[];
  colors: Counted<StorefrontColor>[];
  brands: Counted<Summary>[];
  price: { min: number | null; max: number | null };
}

export interface StorefrontVariant extends Pick<
  ProductVariant,
  'id' | 'sku' | 'price' | 'salePrice' | 'stockQuantity'
> {
  size: Pick<Size, 'id' | 'name' | 'sizeGroup' | 'sortOrder'>;
  color: StorefrontColor;
  effectivePrice: number;
  inStock: boolean;
}

/** `GET /products/:slug`. */
export interface ProductDetail
  extends
    Summary,
    Pick<
      Product,
      | 'gender'
      | 'productType'
      | 'shortDescription'
      | 'description'
      | 'sizeGuide'
      | 'basePrice'
      | 'metaTitle'
      | 'metaDescription'
    > {
  brand: Summary | null;
  category: Summary;
  ageGroup: AgeGroupSummary | null;
  averageRating: number;
  reviewCount: number;
  updatedAt: string;
  images: StorefrontImage[];
  attributes: ProductAttribute[];
  variants: StorefrontVariant[];
}

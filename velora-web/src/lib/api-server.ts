// For Server Components only: caches what it fetches and knows the server's secret.
import { REVIEWS_PER_PAGE, type ProductReview } from '@/types/review';
import type {
  BannerData,
  Facets,
  ProductCardData,
  ProductDetail,
  SitemapData,
  StoreSettings,
  Taxonomy,
} from '@/types/storefront';
import {
  API_URL,
  ApiError,
  toQueryString,
  unwrap,
  type ApiResult,
  type Query,
} from './api-response';

/** How long to keep a response, and the tags that `/api/revalidate` can clear it by. */
export interface CachePolicy {
  revalidate: number;
  tags: string[];
}

async function fetchApi<T>(path: string, cache: CachePolicy | 'no-store'): Promise<ApiResult<T>> {
  const response = await fetch(API_URL + path, {
    // Exempts this server from the API's rate limit, which is per visitor.
    headers: { 'X-Web-Secret': process.env.REVALIDATE_SECRET ?? '' },
    ...(cache === 'no-store' ? { cache } : { next: cache }),
  });
  return unwrap<T>(response.status, await response.text());
}

/**
 * `next build` has to work without the API, so it uses the fallback; the page is then
 * regenerated on a visit. At run time errors are thrown, and Next keeps the last good page.
 */
async function orFallback<T>(request: Promise<T>, fallback: T): Promise<T> {
  try {
    return await request;
  } catch (error) {
    if (process.env.NEXT_PHASE === 'phase-production-build') return fallback;
    throw error;
  }
}

export const DEFAULT_SETTINGS: StoreSettings = {
  storeName: process.env.NEXT_PUBLIC_DEFAULT_STORE_NAME ?? 'VELORA',
  tagline: null,
  logoUrl: null,
  supportEmail: null,
  supportPhone: null,
  storeAddress: null,
  maxCodAmount: 25_000,
  maxCodItems: 10,
  freeDeliveryThreshold: null,
};

export const getSettings = async () =>
  (
    await orFallback(
      fetchApi<StoreSettings>('/settings/public', { revalidate: 300, tags: ['settings'] }),
      { data: DEFAULT_SETTINGS },
    )
  ).data;

export const getTaxonomy = async () =>
  (
    await orFallback(fetchApi<Taxonomy>('/categories', { revalidate: 300, tags: ['categories'] }), {
      data: { categories: [], ageGroups: [] },
    })
  ).data;

/** The pictures at the top of the home page. */
export const getBanners = async () =>
  (
    await orFallback(fetchApi<BannerData[]>('/banners', { revalidate: 300, tags: ['home'] }), {
      data: [],
    })
  ).data;

export const getSitemapData = async () =>
  (
    await orFallback(
      fetchApi<SitemapData>('/seo/sitemap-data', {
        revalidate: 3600,
        tags: ['products', 'categories'],
      }),
      { data: { categories: [], ageGroups: [], products: [] } },
    )
  ).data;

export interface ProductPage {
  products: ProductCardData[];
  total: number;
  totalPages: number;
}

export async function getProducts(
  query: Query,
  cache: CachePolicy | 'no-store',
): Promise<ProductPage> {
  const { data, meta } = await orFallback(
    fetchApi<ProductCardData[]>(`/products${toQueryString(query)}`, cache),
    { data: [] },
  );
  return { products: data, total: meta?.total ?? 0, totalPages: meta?.totalPages ?? 0 };
}

const NO_FACETS: Facets = {
  categories: [],
  sizes: [],
  colors: [],
  brands: [],
  price: { min: null, max: null },
};

export const getFacets = async (query: Query, cache: CachePolicy | 'no-store') =>
  (
    await orFallback(fetchApi<Facets>(`/products/filters${toQueryString(query)}`, cache), {
      data: NO_FACETS,
    })
  ).data;

/** Null when there is no such product, or it is not published. */
async function fetchOfProduct<T>(path: string, slug: string): Promise<ApiResult<T> | null> {
  try {
    return await fetchApi<T>(path, { revalidate: 60, tags: ['products', `product:${slug}`] });
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

const productPath = (slug: string) => `/products/${encodeURIComponent(slug)}`;

/** Null when there is no such product, or it is not published. */
export const getProduct = async (slug: string): Promise<ProductDetail | null> =>
  (await fetchOfProduct<ProductDetail>(productPath(slug), slug))?.data ?? null;

export const getRelatedProducts = async (slug: string): Promise<ProductCardData[]> =>
  (await fetchOfProduct<ProductCardData[]>(`${productPath(slug)}/related`, slug))?.data ?? [];

/** The newest approved reviews. */
export async function getReviews({ id, slug }: Pick<ProductDetail, 'id' | 'slug'>) {
  const path = `/products/${id}/reviews${toQueryString({ limit: REVIEWS_PER_PAGE })}`;
  const result = await fetchOfProduct<ProductReview[]>(path, slug);
  return { reviews: result?.data ?? [], total: result?.meta?.total ?? 0 };
}

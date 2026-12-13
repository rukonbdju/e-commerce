// Separate from listing.ts because next.config.ts cannot load files that use the `@/` alias.

export const LISTS = ['ageGroup', 'gender', 'size', 'color', 'brand'] as const;
export const FLAGS = ['inStock', 'onSale'] as const;
export const PRICES = ['minPrice', 'maxPrice'] as const;

/** Filters that make a listing dynamic; `next.config.ts` rewrites category URLs with these. */
export const FILTER_KEYS = ['category', ...LISTS, ...FLAGS, ...PRICES, 'sort', 'page'] as const;

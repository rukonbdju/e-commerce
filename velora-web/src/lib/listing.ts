import { GENDERS } from '@/types/catalog';
import { toQueryString, type Query } from './api-response';
import { FILTER_KEYS, FLAGS, LISTS, PRICES } from './filter-keys';

export const PAGE_SIZE = 24;

export type ListFilter = (typeof LISTS)[number];

export const SORTS = [
  { value: 'newest', label: 'Newest' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
] as const;

export type Sort = (typeof SORTS)[number]['value'];

/** The filters of a listing, as in its URL. */
export interface ListingFilters
  extends
    Partial<Record<ListFilter, string[]>>,
    Partial<Record<(typeof FLAGS)[number], true>>,
    Partial<Record<(typeof PRICES)[number], number>> {
  q?: string;
  category?: string;
  sort?: Sort;
  page?: number;
}

export type SearchParams = Record<string, string | string[] | undefined>;

/** How a size or color is written in a URL: `EU 30` becomes `EU-30`. */
export const toFilterValue = (name: string) => name.replaceAll(' ', '-');

const MONEY = /^\d{1,8}(\.\d{1,2})?$/;

/** Reads the filters from a URL. Skips anything the API would reject, so old links still work. */
export function parseFilters(params: SearchParams): ListingFilters {
  const read = (name: string) => {
    const value = params[name];
    return (Array.isArray(value) ? value.join(',') : (value ?? '')).trim();
  };
  const filters: ListingFilters = {};

  const q = read('q').slice(0, 100).trim();
  if (q) filters.q = q;
  const category = read('category');
  if (category && category.length <= 120) filters.category = category;
  for (const name of LISTS) {
    const values = read(name)
      .split(',')
      .map((value) => value.trim())
      .filter((value) => value && value.length <= 120)
      .filter((value) => name !== 'gender' || GENDERS.some((gender) => gender === value));
    if (values.length > 0) filters[name] = [...new Set(values)];
  }
  for (const name of FLAGS) if (read(name) === 'true') filters[name] = true;
  for (const name of PRICES) if (MONEY.test(read(name))) filters[name] = Number(read(name));
  const sort = SORTS.find(({ value }) => value === read('sort'));
  if (sort) filters.sort = sort.value;
  const page = Number(read('page'));
  if (Number.isInteger(page) && page > 1 && page <= 100_000) filters.page = page;
  return filters;
}

/** The filters as query parameters, always in the same order. */
export function toQuery(filters: ListingFilters): Query {
  const query: Query = { q: filters.q };
  for (const name of FILTER_KEYS) {
    const value = filters[name];
    query[name] = Array.isArray(value) ? value.join(',') : value;
  }
  return query;
}

export const listingHref = (basePath: string, filters: ListingFilters) =>
  // Commas are safe in a query, and the links are easier to read with them.
  basePath + toQueryString(toQuery(filters)).replaceAll('%2C', ',');

/** Changes some filters; the list starts again at page 1. */
export const withFilters = (filters: ListingFilters, changes: ListingFilters): ListingFilters => ({
  ...filters,
  page: undefined,
  ...changes,
});

/** Adds the value to the filter, or removes it if it is there. */
export function toggleValue(
  filters: ListingFilters,
  name: ListFilter,
  value: string,
): ListingFilters {
  const current = filters[name] ?? [];
  const next = current.includes(value)
    ? current.filter((item) => item !== value)
    : [...current, value];
  return withFilters(filters, { [name]: next.length > 0 ? next : undefined });
}

/** What the filter choices depend on: everything that is not itself chosen from them. */
export const facetQuery = ({ q, category, ageGroup, gender, onSale }: ListingFilters): Query =>
  toQuery({ q, category, ageGroup, gender, onSale });

/** Keeps the search and the order, and drops the rest. */
export const clearFilters = ({ q, sort }: ListingFilters): ListingFilters => ({ q, sort });

/** Page numbers to link to, with null where some are left out: 1 … 4 5 6 … 9. */
export function pageNumbers(page: number, totalPages: number): (number | null)[] {
  const shown = [1, page - 1, page, page + 1, totalPages].filter(
    (number, index, all) => number >= 1 && number <= totalPages && all.indexOf(number) === index,
  );
  shown.sort((a, b) => a - b);
  return shown.flatMap((number, index) => {
    const gap = number - (shown[index - 1] ?? 0);
    if (gap === 1) return [number];
    return gap === 2 ? [number - 1, number] : [null, number];
  });
}

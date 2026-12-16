import Link from 'next/link';
import { buttonClass } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Icon } from '@/components/ui/icons';
import type { ProductPage } from '@/lib/api-server';
import { formatBDT, formatEnum } from '@/lib/formatters';
import {
  clearFilters,
  listingHref,
  pageNumbers,
  toFilterValue,
  toggleValue,
  withFilters,
  type ListingFilters,
} from '@/lib/listing';
import { categoryPath } from '@/lib/navigation';
import type { Taxonomy } from '@/types/storefront';
import { FilterSidebar, ListingToolbar, type FiltersProps } from './filters';
import { ProductGrid } from './product-grid';

interface Chip {
  label: string;
  /** The filters without this one. */
  without: ListingFilters;
}

/** The filters in use, with the names that customers know. */
export function activeChips(
  filters: ListingFilters,
  { sizes, colors, brands }: FiltersProps['facets'],
  { categories, ageGroups }: Taxonomy,
): Chip[] {
  const { category, minPrice, maxPrice, inStock, onSale } = filters;
  const nameOf = (items: { name: string; slug?: string }[], value: string) =>
    items.find(({ name, slug }) => (slug ?? toFilterValue(name)) === value)?.name ?? value;
  const list = (
    name: 'ageGroup' | 'gender' | 'size' | 'color' | 'brand',
    label: (value: string) => string,
  ): Chip[] =>
    (filters[name] ?? []).map((value) => ({
      label: label(value),
      without: toggleValue(filters, name, value),
    }));
  const without = (changes: ListingFilters) => withFilters(filters, changes);

  return [
    ...list('ageGroup', (value) => nameOf(ageGroups, value)),
    ...(category
      ? [
          {
            label: categoryPath(categories, category).at(-1)?.name ?? category,
            without: without({ category: undefined }),
          },
        ]
      : []),
    ...list('gender', formatEnum),
    ...list('size', (value) => `Size: ${nameOf(sizes, value)}`),
    ...list('color', (value) => `Color: ${nameOf(colors, value)}`),
    ...list('brand', (value) => nameOf(brands, value)),
    ...(minPrice !== undefined
      ? [{ label: `From ${formatBDT(minPrice)}`, without: without({ minPrice: undefined }) }]
      : []),
    ...(maxPrice !== undefined
      ? [{ label: `Up to ${formatBDT(maxPrice)}`, without: without({ maxPrice: undefined }) }]
      : []),
    ...(inStock ? [{ label: 'In stock', without: without({ inStock: undefined }) }] : []),
    ...(onSale ? [{ label: 'On sale', without: without({ onSale: undefined }) }] : []),
  ];
}

function PageLinks({
  basePath,
  filters,
  totalPages,
}: {
  basePath: string;
  filters: ListingFilters;
  totalPages: number;
}) {
  if (totalPages <= 1) return null;
  const page = filters.page ?? 1;
  return (
    <nav aria-label="Pages" className="mt-14">
      <ul className="flex flex-wrap justify-center gap-1">
        {pageNumbers(page, totalPages).map((number, index) => (
          <li key={index} className="grid size-11 place-items-center text-sm tabular-nums">
            {number === null ? (
              '…'
            ) : (
              <Link
                href={listingHref(basePath, {
                  ...filters,
                  page: number === 1 ? undefined : number,
                })}
                aria-label={`Page ${number}`}
                aria-current={number === page ? 'page' : undefined}
                className="grid size-11 place-items-center rounded-sm hover:bg-subtle aria-[current]:bg-ink aria-[current]:text-canvas"
              >
                {number}
              </Link>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** A filterable grid of products. All of its state is in the URL. */
export function Listing({
  results: { products, total, totalPages },
  taxonomy,
  ...props
}: Omit<FiltersProps, 'ageGroups'> & { results: ProductPage; taxonomy: Taxonomy }) {
  const { basePath, filters, facets } = props;
  const chips = activeChips(filters, facets, taxonomy);
  const fields = { ...props, ageGroups: taxonomy.ageGroups };
  const clearHref = listingHref(basePath, clearFilters(filters));

  return (
    <div className="lg:grid lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-10">
      <FilterSidebar {...fields} />
      <section aria-label="Products">
        <div className="sticky top-16 z-20 -mx-4 mb-5 flex items-center gap-4 border-b border-line bg-canvas/95 px-4 pb-3 backdrop-blur max-lg:-mt-6 max-lg:pt-3 md:mx-0 md:px-0">
          <ListingToolbar {...fields} activeCount={chips.length} />
          <p role="status" className="order-first hidden text-sm text-ink-soft md:block">
            {total} {total === 1 ? 'item' : 'items'}
          </p>
        </div>
        {chips.length > 0 && (
          <ul aria-label="Active filters" className="mb-4 flex flex-wrap items-center gap-2">
            {chips.map(({ label, without }) => (
              <li key={label}>
                <Link
                  href={listingHref(basePath, without)}
                  scroll={false}
                  aria-label={`Remove filter ${label}`}
                  className="flex min-h-11 items-center gap-2 rounded-full bg-subtle px-4 text-xs font-medium transition-colors hover:bg-sand md:min-h-9"
                >
                  {label}
                  <Icon name="close" className="size-3" />
                </Link>
              </li>
            ))}
            <li>
              <Link
                href={clearHref}
                scroll={false}
                className="flex min-h-11 items-center px-2 text-xs underline underline-offset-4 hover:text-gold-text md:min-h-8"
              >
                Clear all
              </Link>
            </li>
          </ul>
        )}
        {products.length > 0 ? (
          <>
            <h2 className="sr-only">Products</h2>
            <ProductGrid products={products} preloadCount={2} className="lg:max-xl:grid-cols-3!" />
          </>
        ) : (
          <EmptyState
            icon="search"
            title="No products found"
            action={
              chips.length > 0 || filters.page ? (
                <Link href={clearHref} className={buttonClass({ size: 'md' })}>
                  Clear filters
                </Link>
              ) : (
                <Link href="/" className={buttonClass({ size: 'md' })}>
                  Continue shopping
                </Link>
              )
            }
          >
            {chips.length > 0
              ? 'Try removing a filter or two.'
              : 'Please check back soon, or try another search.'}
          </EmptyState>
        )}
        <PageLinks basePath={basePath} filters={filters} totalPages={totalPages} />
      </section>
    </div>
  );
}

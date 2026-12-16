import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  getFacets,
  getProducts,
  getSettings,
  getTaxonomy,
  type CachePolicy,
} from '@/lib/api-server';
import { facetQuery, listingHref, PAGE_SIZE, toQuery, type ListingFilters } from '@/lib/listing';
import { categoryHref, categoryPath, type NavLink } from '@/lib/navigation';
import { openGraph } from '@/lib/seo';
import type { Taxonomy } from '@/types/storefront';
import { Breadcrumbs } from './breadcrumbs';
import { Listing } from './listing';

interface Landing {
  name: string;
  description: string | null;
  scope: ListingFilters;
  parents: NavLink[];
  pills: NavLink[];
}

/** What a slug stands for: a category, or else an age group. */
export function findLanding(
  { categories, ageGroups }: Taxonomy,
  slug: string,
): Landing | undefined {
  const link = (category: { name: string; slug: string }) => ({
    label: category.name,
    href: categoryHref(category.slug),
  });
  const path = categoryPath(categories, slug);
  const category = path.at(-1);
  if (category) {
    return {
      name: category.name,
      description: category.description,
      scope: { category: slug },
      parents: path.slice(0, -1).map(link),
      pills: category.children.map(link),
    };
  }
  const ageGroup = ageGroups.find((group) => group.slug === slug);
  return (
    ageGroup && {
      name: ageGroup.name,
      description: ageGroup.ageRangeLabel,
      scope: { ageGroup: [slug] },
      parents: [],
      pills: categories.map((item) => ({
        label: item.name,
        href: listingHref(categoryHref(item.slug), { ageGroup: [slug] }),
      })),
    }
  );
}

export async function categoryMetadata(slug: string, page?: number): Promise<Metadata> {
  const [taxonomy, { storeName }] = await Promise.all([getTaxonomy(), getSettings()]);
  const landing = findLanding(taxonomy, slug);
  if (!landing) return { title: 'Page not found' };
  const path = listingHref(categoryHref(slug), { page });
  return {
    title: page ? `${landing.name}, page ${page}` : landing.name,
    description:
      landing.description ??
      `Shop ${landing.name} online in Bangladesh with Cash on Delivery nationwide.`,
    alternates: { canonical: path },
    openGraph: openGraph(storeName, path),
  };
}

/** The category page, with or without filters. */
export async function CategoryView({
  slug,
  filters: allFilters,
  cache,
}: {
  slug: string;
  filters: ListingFilters;
  cache: CachePolicy | 'no-store';
}) {
  const taxonomy = await getTaxonomy();
  const landing = findLanding(taxonomy, slug);
  if (!landing) notFound();
  const { name, description, scope, parents, pills } = landing;
  // What the page is about is not also a filter on it.
  const filters = { ...allFilters };
  for (const name of ['category', 'ageGroup'] as const) if (scope[name]) delete filters[name];
  const scoped = { ...filters, ...scope };
  const [results, facets] = await Promise.all([
    getProducts({ ...toQuery(scoped), limit: PAGE_SIZE }, cache),
    getFacets(facetQuery(scoped), cache),
  ]);

  return (
    <>
      <header className="border-b border-line bg-linear-to-r from-subtle to-sand">
        <div className="container-page pt-4 pb-8 md:pb-10">
          <Breadcrumbs links={parents} current={name} />
          <h1 className="mt-3 heading-lg">{name}</h1>
          {description && <p className="mt-1 max-w-2xl body-base text-ink-soft">{description}</p>}
          {pills.length > 0 && (
            <nav aria-label="Subcategories" className="mt-6">
              <ul className="scroll-strip -mx-4 flex gap-2 px-4 md:mx-0 md:flex-wrap md:px-0">
                {pills.map(({ label, href }) => (
                  <li key={href}>
                    <Link
                      href={href}
                      className="flex min-h-11 items-center rounded-full border border-line bg-surface px-4 text-sm font-medium whitespace-nowrap -outline-offset-2 transition-colors hover:border-ink hover:bg-ink hover:text-canvas"
                    >
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          )}
        </div>
      </header>
      <div className="container-page py-6 lg:py-8">
        <Listing
          basePath={categoryHref(slug)}
          scope={scope}
          filters={filters}
          facets={facets}
          results={results}
          taxonomy={taxonomy}
        />
      </div>
    </>
  );
}

import type { Metadata } from 'next';
import Form from 'next/form';
import { Listing } from '@/components/storefront/listing';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/field';
import { getFacets, getProducts, getTaxonomy } from '@/lib/api-server';
import { facetQuery, PAGE_SIZE, parseFilters, toQuery, type SearchParams } from '@/lib/listing';

interface Props {
  searchParams: Promise<SearchParams>;
}

function titleOf({ q, onSale }: ReturnType<typeof parseFilters>) {
  if (q) return `Results for “${q}”`;
  return onSale ? 'Sale' : 'All products';
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  return {
    title: titleOf(parseFilters(await searchParams)),
    robots: { index: false, follow: true },
  };
}

export default async function SearchPage({ searchParams }: Props) {
  const filters = parseFilters(await searchParams);
  const [taxonomy, results, facets] = await Promise.all([
    getTaxonomy(),
    getProducts({ ...toQuery(filters), limit: PAGE_SIZE }, 'no-store'),
    getFacets(facetQuery(filters), 'no-store'),
  ]);

  return (
    <>
      <header className="border-b border-line bg-linear-to-r from-subtle to-sand">
        <div className="container-page grid items-center gap-5 py-8 md:grid-cols-2 md:gap-10 md:py-10">
          <h1 className="heading-lg break-words">{titleOf(filters)}</h1>
          <Form action="/search" role="search" className="flex items-end gap-2">
            <div className="grow">
              <TextField
                // Follows the URL when it changes.
                key={filters.q}
                type="search"
                name="q"
                label="Search products"
                hideLabel
                size="md"
                placeholder="Search for shoes, shirts, rompers..."
                maxLength={100}
                defaultValue={filters.q}
              />
            </div>
            <Button type="submit" size="md">
              Search
            </Button>
          </Form>
        </div>
      </header>
      <div className="container-page py-6 lg:py-8">
        <Listing
          basePath="/search"
          scope={{}}
          filters={filters}
          facets={facets}
          results={results}
          taxonomy={taxonomy}
        />
      </div>
    </>
  );
}

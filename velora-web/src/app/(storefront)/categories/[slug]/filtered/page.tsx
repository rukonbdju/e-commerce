import { categoryMetadata, CategoryView } from '@/components/storefront/category-view';
import { parseFilters, type SearchParams } from '@/lib/listing';

interface Props {
  params: Promise<{ slug: string }>;
  searchParams: Promise<SearchParams>;
}

/** Only page numbers are part of the canonical URL; filtered lists point to the full one. */
export async function generateMetadata({ params, searchParams }: Props) {
  const { page, ...filters } = parseFilters(await searchParams);
  const onlyPaged = Object.keys(filters).length === 0;
  return categoryMetadata((await params).slug, onlyPaged ? page : undefined);
}

/** Never visited directly: shown for category URLs that have filters or a page number. */
export default async function FilteredCategoryPage({ params, searchParams }: Props) {
  const { slug } = await params;
  // The path already says which category or search this is.
  const filters = { ...parseFilters(await searchParams), q: undefined };
  return <CategoryView slug={slug} filters={filters} cache="no-store" />;
}

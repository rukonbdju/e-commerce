import { categoryMetadata, CategoryView } from '@/components/storefront/category-view';

export const revalidate = 120;

// Each page is rendered on its first visit and then cached.
export const generateStaticParams = () => [];

interface Props {
  params: Promise<{ slug: string }>;
}

export const generateMetadata = async ({ params }: Props) => categoryMetadata((await params).slug);

/** Without filters. `next.config.ts` sends URLs with filters to `filtered/`. */
export default async function CategoryPage({ params }: Props) {
  const { slug } = await params;
  const tags = ['products', 'categories', `category:${slug}`];
  return <CategoryView slug={slug} filters={{}} cache={{ revalidate: 120, tags }} />;
}

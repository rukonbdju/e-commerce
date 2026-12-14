import type { MetadataRoute } from 'next';
import { getSitemapData } from '@/lib/api-server';
import { categoryHref, productHref } from '@/lib/navigation';
import { absoluteUrl } from '@/lib/seo';
import type { SitemapPage } from '@/types/storefront';

export const revalidate = 3600;

const FIXED_PAGES = [
  '/',
  '/about',
  '/contact',
  '/faq',
  '/track-order',
  '/return-policy',
  '/privacy-policy',
  '/terms',
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { categories, ageGroups, products } = await getSitemapData();
  const entries = (pages: SitemapPage[], href: (slug: string) => string) =>
    pages.map(({ slug, updatedAt }) => ({ url: absoluteUrl(href(slug)), lastModified: updatedAt }));
  return [
    ...FIXED_PAGES.map((path) => ({ url: absoluteUrl(path) })),
    ...entries([...categories, ...ageGroups], categoryHref),
    ...entries(products, productHref),
  ];
}

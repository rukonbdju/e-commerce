import type { AgeGroupSummary, CategoryNode, Taxonomy } from '@/types/storefront';

export interface NavLink {
  label: string;
  href: string;
}

export interface NavSection extends NavLink {
  links: NavLink[];
}

/** A link in the main menu; with sections it opens a panel. */
export interface NavItem extends NavLink {
  sections?: NavSection[];
}

export const categoryHref = (slug: string) => `/categories/${slug}`;
export const productHref = (slug: string) => `/products/${slug}`;

/** Pages that make no sense right after logging in. */
const SIGNED_OUT_PAGES = /^\/(login|register|forgot-password|reset-password)(\/|$)/;

/** Where customers go after logging in: only pages of this shop, or else their account. */
export function safeNextPath(next: string | string[] | undefined): string {
  const base = 'http://shop.invalid';
  const url = typeof next === 'string' && URL.canParse(next, base) ? new URL(next, base) : null;
  const isShopPage =
    url?.origin === base &&
    !url.pathname.startsWith('//') && // would lead to another site
    !SIGNED_OUT_PAGES.test(url.pathname);
  return isShopPage ? url.pathname + url.search : '/account';
}

/** The categories from the home page down to this one; empty if there is none. */
export function categoryPath(categories: CategoryNode[], slug: string): CategoryNode[] {
  for (const category of categories) {
    if (category.slug === slug) return [category];
    const path = categoryPath(category.children, slug);
    if (path.length > 0) return [category, ...path];
  }
  return [];
}

/** Leaves out categories without any of these products. */
function pruneCategories(categories: CategoryNode[], stockedIds: Set<number>): CategoryNode[] {
  return categories.flatMap((category) => {
    const children = pruneCategories(category.children, stockedIds);
    return children.length > 0 || stockedIds.has(category.id) ? [{ ...category, children }] : [];
  });
}

/** The categories that have products for an age group, linking to just those products. */
export function ageGroupSections(
  categories: CategoryNode[],
  ageGroup: AgeGroupSummary,
  stockedIds: number[],
): NavSection[] {
  const link = ({ name, slug }: CategoryNode): NavLink => ({
    label: name,
    href: `${categoryHref(slug)}?ageGroup=${ageGroup.slug}`,
  });
  return pruneCategories(categories, new Set(stockedIds)).map((category) => ({
    ...link(category),
    links: category.children.map(link),
  }));
}

/** @param stockedIds the IDs of the categories with products, by age group slug */
export function buildNavigation(
  { categories, ageGroups }: Taxonomy,
  stockedIds: Record<string, number[]>,
): NavItem[] {
  const accessories = categories.find(({ slug }) => slug === 'accessories');
  return [
    ...ageGroups.map((ageGroup) => ({
      label: ageGroup.name,
      href: categoryHref(ageGroup.slug),
      sections: ageGroupSections(categories, ageGroup, stockedIds[ageGroup.slug] ?? []),
    })),
    ...(accessories ? [{ label: accessories.name, href: categoryHref(accessories.slug) }] : []),
    { label: 'Sale', href: '/search?onSale=true' },
  ];
}

import type { CategoryNode } from '@/types/storefront';

export interface NavLink {
  label: string;
  href: string;
}

export interface NavSection extends NavLink {
  links: NavLink[];
}

/** A link in the main menu; with sections it opens a panel. */
export interface NavItem extends NavLink {
  /** What to call the link itself inside the panel. */
  allLabel?: string;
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

/** More top level categories than this do not fit next to the logo. */
const MENU_SIZE = 5;

const categoryLink = ({ name, slug }: CategoryNode): NavLink => ({
  label: name,
  href: categoryHref(slug),
});

const categorySections = (categories: CategoryNode[]): NavSection[] =>
  categories.map((category) => ({
    ...categoryLink(category),
    links: category.children.map(categoryLink),
  }));

/** @param stockedIds the IDs of the categories with products; the menu leaves out the others */
export function buildNavigation(categories: CategoryNode[], stockedIds: number[]): NavItem[] {
  const stocked = pruneCategories(categories, new Set(stockedIds));
  // A "More" for a single category would take as much room as the category itself.
  const count = stocked.length > MENU_SIZE + 1 ? MENU_SIZE : stocked.length;
  const others = stocked.slice(count);
  const menu: NavItem[] = stocked.slice(0, count).map((category) => ({
    ...categoryLink(category),
    sections: categorySections(category.children),
  }));
  if (others.length > 0) {
    menu.push({
      label: 'More',
      href: '/search',
      allLabel: 'All products',
      sections: categorySections(others),
    });
  }
  return [...menu, { label: 'Sale', href: '/search?onSale=true' }];
}

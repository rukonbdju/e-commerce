import { expect, it } from 'vitest';
import type { CategoryNode } from '@/types/storefront';
import { buildNavigation, categoryPath, safeNextPath } from './navigation';

const node = (id: number, slug: string, children: CategoryNode[] = []): CategoryNode => ({
  id,
  name: slug,
  slug,
  description: null,
  imageUrl: null,
  children,
});
const categories = [
  node(1, 'clothing', [node(2, 'dresses'), node(3, 'suits')]),
  node(4, 'footwear', [node(5, 'heels')]),
  node(6, 'accessories'),
];
const SALE = { label: 'Sale', href: '/search?onSale=true' };

it('lists the categories that have products, with their subcategories', () => {
  expect(buildNavigation(categories, [2, 6])).toEqual([
    {
      label: 'clothing',
      href: '/categories/clothing',
      sections: [{ label: 'dresses', href: '/categories/dresses', links: [] }],
    },
    { label: 'accessories', href: '/categories/accessories', sections: [] },
    SALE,
  ]);
  expect(buildNavigation(categories, [])).toEqual([SALE]);
});

it('puts the categories that do not fit under More', () => {
  const ids = [1, 2, 3, 4, 5, 6, 7];
  const many = ids.map((id) => node(id, `c${id}`));
  const labels = (count: number) =>
    buildNavigation(many.slice(0, count), ids).map(({ label }) => label);
  expect(labels(6)).toEqual(['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'Sale']);
  expect(labels(7)).toEqual(['c1', 'c2', 'c3', 'c4', 'c5', 'More', 'Sale']);
  expect(buildNavigation(many, ids)[5]).toEqual({
    label: 'More',
    href: '/search',
    allLabel: 'All products',
    sections: [
      { label: 'c6', href: '/categories/c6', links: [] },
      { label: 'c7', href: '/categories/c7', links: [] },
    ],
  });
});

it('finds the path to a category', () => {
  expect(categoryPath(categories, 'heels').map(({ slug }) => slug)).toEqual(['footwear', 'heels']);
  expect(categoryPath(categories, 'unknown')).toEqual([]);
});

it('goes only to pages of the shop after logging in', () => {
  expect(safeNextPath('/checkout')).toBe('/checkout');
  expect(safeNextPath('/search?q=tee')).toBe('/search?q=tee');
  for (const next of [
    undefined,
    ['/cart', '/checkout'],
    'https://evil.test/cart',
    '//evil.test',
    '/\\evil.test',
    '/.//evil.test',
    'javascript:alert(1)',
    '/login?next=/cart',
    '/register',
  ]) {
    expect(safeNextPath(next)).toBe('/account');
  }
});

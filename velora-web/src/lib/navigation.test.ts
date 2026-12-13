import { expect, it } from 'vitest';
import type { CategoryNode } from '@/types/storefront';
import { buildNavigation, categoryPath } from './navigation';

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
const ageGroups = [{ id: 1, name: 'Kids', slug: 'kids', ageRangeLabel: null }];

it('lists age groups with only the categories that have products for them', () => {
  expect(buildNavigation({ categories, ageGroups }, { kids: [2, 6] })).toEqual([
    {
      label: 'Kids',
      href: '/categories/kids',
      sections: [
        {
          label: 'clothing',
          href: '/categories/clothing?ageGroup=kids',
          links: [{ label: 'dresses', href: '/categories/dresses?ageGroup=kids' }],
        },
        { label: 'accessories', href: '/categories/accessories?ageGroup=kids', links: [] },
      ],
    },
    { label: 'accessories', href: '/categories/accessories' },
    { label: 'Sale', href: '/search?onSale=true' },
  ]);
});

it('finds the path to a category', () => {
  expect(categoryPath(categories, 'heels').map(({ slug }) => slug)).toEqual(['footwear', 'heels']);
  expect(categoryPath(categories, 'unknown')).toEqual([]);
});

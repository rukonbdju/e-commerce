import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import { api } from '@/lib/api-client';
import type { ListingFilters } from '@/lib/listing';
import type { Facets, Taxonomy } from '@/types/storefront';
import { findLanding } from './category-view';
import { Listing } from './listing';

const push = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }), notFound: vi.fn() }));
vi.mock('@/lib/api-client', async (original) => ({
  ...(await original<typeof import('@/lib/api-client')>()),
  api: { get: vi.fn() },
}));

const facets: Facets = {
  categories: [{ id: 2, name: 'Sneakers', slug: 'sneakers', count: 1 }],
  sizes: [{ id: 1, name: 'EU 30', sizeGroup: 'FOOTWEAR', count: 2 }],
  colors: [{ id: 1, name: 'Black', hexCode: '#000000', count: 2 }],
  brands: [],
  price: { min: 950, max: 4200 },
};
const taxonomy: Taxonomy = {
  categories: [
    {
      id: 1,
      name: 'Footwear',
      slug: 'footwear',
      description: null,
      imageUrl: null,
      children: [
        {
          id: 2,
          name: 'Sneakers',
          slug: 'sneakers',
          description: null,
          imageUrl: null,
          children: [],
        },
      ],
    },
  ],
  ageGroups: [{ id: 1, name: 'Kids', slug: 'kids', ageRangeLabel: '2-12 Years' }],
};

const listing = (filters: ListingFilters, totalPages = 0) => (
  <Listing
    basePath="/categories/kids"
    scope={{ ageGroup: ['kids'] }}
    filters={filters}
    facets={facets}
    results={{ products: [], total: 0, totalPages }}
    taxonomy={taxonomy}
  />
);
const sidebar = () => within(screen.getByRole('complementary', { name: 'Filters' }));

beforeEach(() => {
  push.mockReset();
  vi.mocked(api.get).mockResolvedValue({
    data: [],
    meta: { page: 1, limit: 1, total: 7, totalPages: 7 },
  });
});

it('links each chip to the list without that filter', () => {
  render(listing({ size: ['EU-30'], color: ['Black'], minPrice: 1000, page: 2 }));
  expect(screen.getByRole('link', { name: 'Remove filter Size: EU 30' })).toHaveAttribute(
    'href',
    '/categories/kids?color=Black&minPrice=1000',
  );
  for (const name of ['Clear all', 'Clear filters']) {
    expect(screen.getByRole('link', { name })).toHaveAttribute('href', '/categories/kids');
  }
});

it('applies desktop filters at once and keeps the focus on the next page', async () => {
  const { unmount } = render(listing({ page: 3 }));
  expect(sidebar().queryByText('Age group')).not.toBeInTheDocument(); // the page itself
  await userEvent.click(sidebar().getByRole('checkbox', { name: 'EU 30' }));
  expect(push).toHaveBeenCalledWith('/categories/kids?size=EU-30', { scroll: false });
  unmount();
  render(listing({ size: ['EU-30'] }));
  expect(sidebar().getByRole('checkbox', { name: 'EU 30', checked: true })).toHaveFocus();
});

it('applies a price with Enter and ignores text', async () => {
  render(listing({}));
  await userEvent.type(sidebar().getByLabelText('From'), 'abc{Enter}');
  expect(push).not.toHaveBeenCalled();
  await userEvent.type(sidebar().getByLabelText('From'), '1000{Enter}');
  expect(push).toHaveBeenCalledExactlyOnceWith('/categories/kids?minPrice=1000', { scroll: false });
});

it('counts the results in the mobile drawer before applying', async () => {
  render(listing({}));
  await userEvent.click(screen.getByRole('button', { name: 'Filters' }));
  const drawer = within(screen.getByRole('dialog', { name: 'Filters' }));
  await userEvent.click(drawer.getByRole('checkbox', { name: 'Black' }));
  expect(push).not.toHaveBeenCalled();
  await waitFor(() =>
    expect(api.get).toHaveBeenLastCalledWith('/products?ageGroup=kids&color=Black&limit=1'),
  );
  await act(async () => drawer.getByRole('button', { name: 'Show 7 results' }).click());
  expect(push).toHaveBeenCalledWith('/categories/kids?color=Black', { scroll: false });
});

it('links to the other pages', () => {
  render(listing({ size: ['EU-30'], page: 2 }, 3));
  const pages = within(screen.getByRole('navigation', { name: 'Pages' }));
  expect(pages.getByRole('link', { name: 'Page 1' })).toHaveAttribute(
    'href',
    '/categories/kids?size=EU-30',
  );
  expect(pages.getByRole('link', { name: 'Page 2' })).toHaveAttribute('aria-current', 'page');
});

it('finds categories first, then age groups', () => {
  expect(findLanding(taxonomy, 'sneakers')).toMatchObject({
    scope: { category: 'sneakers' },
    parents: [{ label: 'Footwear', href: '/categories/footwear' }],
  });
  expect(findLanding(taxonomy, 'kids')).toMatchObject({
    scope: { ageGroup: ['kids'] },
    pills: [{ label: 'Footwear', href: '/categories/footwear?ageGroup=kids' }],
  });
  expect(findLanding(taxonomy, 'missing')).toBeUndefined();
});

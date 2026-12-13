import { describe, expect, it } from 'vitest';
import {
  clearFilters,
  listingHref,
  pageNumbers,
  parseFilters,
  toggleValue,
  withFilters,
} from './listing';

describe('parseFilters', () => {
  it('reads every filter, and the URL it builds reads the same', () => {
    const filters = parseFilters({
      q: ' kids sneaker ',
      category: 'footwear',
      ageGroup: 'kids,teens',
      gender: 'BOYS',
      size: ['EU-30', 'EU-31'],
      color: 'Black',
      minPrice: '1000',
      maxPrice: '5000.50',
      inStock: 'true',
      sort: 'price_asc',
      page: '2',
    });
    expect(filters).toEqual({
      q: 'kids sneaker',
      category: 'footwear',
      ageGroup: ['kids', 'teens'],
      gender: ['BOYS'],
      size: ['EU-30', 'EU-31'],
      color: ['Black'],
      minPrice: 1000,
      maxPrice: 5000.5,
      inStock: true,
      sort: 'price_asc',
      page: 2,
    });
    const href = listingHref('/search', filters);
    expect(href).toContain('size=EU-30,EU-31');
    expect(parseFilters(Object.fromEntries(new URL(href, 'http://x').searchParams))).toEqual(
      filters,
    );
  });

  it('skips values the API would reject', () => {
    expect(
      parseFilters({
        q: ' ',
        gender: 'ALIEN',
        size: ',',
        minPrice: '-5',
        maxPrice: 'abc',
        inStock: 'maybe',
        sort: 'random',
        page: '0',
        utm_source: 'facebook',
      }),
    ).toEqual({});
  });
});

it('toggles values and goes back to page 1', () => {
  const filters = { size: ['EU-30'], page: 3 };
  expect(listingHref('/x', toggleValue(filters, 'size', 'EU-31'))).toBe('/x?size=EU-30,EU-31');
  expect(listingHref('/x', toggleValue(filters, 'size', 'EU-30'))).toBe('/x');
  expect(listingHref('/x', withFilters(filters, { page: 2 }))).toBe('/x?size=EU-30&page=2');
});

it('clears the filters but not the search', () => {
  expect(clearFilters({ q: 'shirt', sort: 'newest', size: ['M'], page: 2 })).toEqual({
    q: 'shirt',
    sort: 'newest',
  });
});

it.each([
  [1, 1, [1]],
  [1, 3, [1, 2, 3]],
  [5, 9, [1, null, 4, 5, 6, null, 9]],
  [4, 5, [1, 2, 3, 4, 5]],
  [50, 2, [1, 2]],
])('links from page %i of %i', (page, totalPages, expected) => {
  expect(pageNumbers(page, totalPages)).toEqual(expected);
});

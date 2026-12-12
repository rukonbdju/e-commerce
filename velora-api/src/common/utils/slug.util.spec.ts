import { slugFor, slugify } from './slug.util';

describe('slugs', () => {
  it.each([
    ["Kids' Sandals & Clogs", 'kids-sandals-clogs'],
    ['  Café -- T-Shirt (2 pack) ', 'cafe-t-shirt-2-pack'],
    ['জুতা', ''],
  ])('makes %p into %p', (text, slug) => {
    expect(slugify(text)).toBe(slug);
  });

  it('prefers the given slug and needs one for names it cannot convert', () => {
    expect(slugFor({ name: 'Shoes', slug: 'juta' })).toBe('juta');
    expect(slugFor({ name: 'জুতা', slug: 'juta' })).toBe('juta');
    expect(() => slugFor({ name: 'জুতা' })).toThrow();
  });
});

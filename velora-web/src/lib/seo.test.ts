import { expect, it } from 'vitest';
import type { ProductDetail, StorefrontVariant } from '@/types/storefront';
import { DEFAULT_SETTINGS } from './api-server';
import { breadcrumbJsonLd, openGraph, productJsonLd, productMetadata, storeJsonLd } from './seo';

const variant = (effectivePrice: number, inStock: boolean) =>
  ({ sku: `SKU-${effectivePrice}`, effectivePrice, inStock }) as StorefrontVariant;

const product = {
  name: 'Air Runner',
  slug: 'air-runner',
  description: 'Breathable mesh sneaker.',
  shortDescription: null,
  metaTitle: null,
  metaDescription: null,
  basePrice: 4000,
  brand: null,
  averageRating: 0,
  reviewCount: 0,
  images: [{ id: 1, url: 'https://ik.imagekit.io/velora/main.jpg' }],
  variants: [variant(3850, false), variant(3450, true)],
} as unknown as ProductDetail;

it('describes a product with its price range', () => {
  const data = productJsonLd(product);
  expect(data).toMatchObject({
    '@type': 'Product',
    name: 'Air Runner',
    description: 'Breathable mesh sneaker.',
    sku: 'SKU-3850',
    image: ['https://ik.imagekit.io/velora/main.jpg?tr=w-1000'],
    offers: {
      '@type': 'AggregateOffer',
      priceCurrency: 'BDT',
      lowPrice: '3450',
      highPrice: '3850',
      offerCount: 2,
      availability: 'https://schema.org/InStock',
      url: 'http://localhost:3000/products/air-runner',
    },
  });
  // JSON leaves out undefined values.
  expect(Object.keys(JSON.parse(JSON.stringify(data)) as object)).not.toEqual(
    expect.arrayContaining(['brand']),
  );
  expect(data.aggregateRating).toBeUndefined();
});

it('adds the brand and rating when there are any', () => {
  const data = productJsonLd({
    ...product,
    brand: { id: 1, name: 'Acme', slug: 'acme' },
    averageRating: 4.5,
    reviewCount: 2,
    variants: [variant(3850, false)],
  });
  expect(data).toMatchObject({
    brand: { '@type': 'Brand', name: 'Acme' },
    aggregateRating: { '@type': 'AggregateRating', ratingValue: 4.5, reviewCount: 2 },
    offers: { availability: 'https://schema.org/OutOfStock' },
  });
  expect(productJsonLd({ ...product, variants: [] }).offers).toBeUndefined();
});

it('puts the lowest price in the title unless the admin wrote one', () => {
  const metadata = productMetadata(product, 'VELORA');
  expect(metadata.title).toMatch(/^Air Runner — ৳\s?3,450$/);
  expect(metadata.alternates).toEqual({ canonical: '/products/air-runner' });
  expect(metadata.openGraph).toMatchObject({
    url: '/products/air-runner',
    siteName: 'VELORA',
    images: [
      {
        url: 'https://ik.imagekit.io/velora/main.jpg?tr=w-1200%2Ch-630%2Ccm-pad_resize%2Cbg-FAF8F5%2Cf-jpg',
        alt: 'Air Runner',
      },
    ],
  });
  expect(productMetadata({ ...product, metaTitle: 'Best shoe' }, 'VELORA').title).toBe('Best shoe');
});

it('shares the store image for pages without a picture', () => {
  expect(openGraph('VELORA', '/').images).toEqual([
    { url: '/opengraph-image', width: 1200, height: 630, alt: 'VELORA' },
  ]);
});

it('describes the store, its search and the breadcrumbs', () => {
  expect(storeJsonLd(DEFAULT_SETTINGS)['@graph']).toMatchObject([
    { '@type': 'Organization', url: 'http://localhost:3000/' },
    {
      '@type': 'WebSite',
      potentialAction: {
        target: { urlTemplate: 'http://localhost:3000/search?q={search_term_string}' },
      },
    },
  ]);
  expect(breadcrumbJsonLd([{ label: 'Home', href: '/' }], 'Shoes').itemListElement).toEqual([
    { '@type': 'ListItem', position: 1, name: 'Home', item: 'http://localhost:3000/' },
    { '@type': 'ListItem', position: 2, name: 'Shoes' },
  ]);
});

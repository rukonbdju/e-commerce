// Link previews and structured data for search engines (doc 04 §4).
import type { Metadata } from 'next';
import type { ProductDetail, StoreSettings } from '@/types/storefront';
import { formatBDT } from './formatters';
import { imagekitUrl } from './imagekit';
import { productHref, type NavLink } from './navigation';

export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

export const absoluteUrl = (path: string) => new URL(path, SITE_URL).href;

/**
 * A page that sets `openGraph` replaces the layout's completely, so it needs all of this. Next
 * adds the title and description, and copies everything to the Twitter tags.
 */
export function openGraph(
  storeName: string,
  path?: string,
  image = { url: '/opengraph-image', alt: storeName },
) {
  return {
    type: 'website',
    siteName: storeName,
    url: path,
    images: [{ ...image, width: 1200, height: 630 }],
  } satisfies Metadata['openGraph'];
}

const pricesOf = ({ variants }: ProductDetail) =>
  variants.map(({ effectivePrice }) => effectivePrice);

export function productMetadata(product: ProductDetail, storeName: string): Metadata {
  const { name, slug, metaTitle, metaDescription, shortDescription, basePrice, images } = product;
  const prices = pricesOf(product);
  const price = prices.length > 0 ? Math.min(...prices) : basePrice;
  const path = productHref(slug);
  const picture = images[0] && {
    url: imagekitUrl(images[0].url, 'w-1200,h-630,cm-pad_resize,bg-FAF8F5,f-jpg'),
    alt: name,
  };
  return {
    title: metaTitle ?? `${name} — ${formatBDT(price)}`,
    description:
      metaDescription ??
      [`Buy ${name} online in Bangladesh with Cash on Delivery.`, shortDescription]
        .filter(Boolean)
        .join(' '),
    alternates: { canonical: path },
    openGraph: openGraph(storeName, path, picture),
  };
}

export function productJsonLd(product: ProductDetail) {
  const { name, slug, description, shortDescription, images, brand, variants } = product;
  const { averageRating, reviewCount } = product;
  const prices = pricesOf(product);
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name,
    description: shortDescription ?? description,
    image: images.map(({ url }) => imagekitUrl(url, 'w-1000')),
    sku: variants[0]?.sku,
    brand: brand ? { '@type': 'Brand', name: brand.name } : undefined,
    aggregateRating:
      reviewCount > 0
        ? { '@type': 'AggregateRating', ratingValue: averageRating, reviewCount }
        : undefined,
    offers:
      variants.length > 0
        ? {
            '@type': 'AggregateOffer',
            priceCurrency: 'BDT',
            lowPrice: String(Math.min(...prices)),
            highPrice: String(Math.max(...prices)),
            offerCount: variants.length,
            availability: `https://schema.org/${
              variants.some(({ inStock }) => inStock) ? 'InStock' : 'OutOfStock'
            }`,
            url: absoluteUrl(productHref(slug)),
          }
        : undefined,
  };
}

export function breadcrumbJsonLd(links: NavLink[], current: string) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      ...links.map(({ label, href }) => ({ name: label, item: absoluteUrl(href) })),
      { name: current },
    ].map((item, index) => ({ '@type': 'ListItem', position: index + 1, ...item })),
  };
}

export function storeJsonLd({ storeName, logoUrl, supportEmail, supportPhone }: StoreSettings) {
  const url = absoluteUrl('/');
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        name: storeName,
        url,
        logo: logoUrl ?? undefined,
        email: supportEmail ?? undefined,
        telephone: supportPhone ?? undefined,
      },
      {
        '@type': 'WebSite',
        name: storeName,
        url,
        potentialAction: {
          '@type': 'SearchAction',
          target: {
            '@type': 'EntryPoint',
            urlTemplate: `${url}search?q={search_term_string}`,
          },
          'query-input': 'required name=search_term_string',
        },
      },
    ],
  };
}

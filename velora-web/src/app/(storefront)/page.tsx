import type { Metadata } from 'next';
import Link from 'next/link';
import { JsonLd } from '@/components/storefront/json-ld';
import { ProductGrid } from '@/components/storefront/product-grid';
import { ProductImage } from '@/components/storefront/product-image';
import { buttonClass } from '@/components/ui/button';
import { Icon, type IconName } from '@/components/ui/icons';
import { getProducts, getSettings, getTaxonomy, type CachePolicy } from '@/lib/api-server';
import { categoryHref } from '@/lib/navigation';
import { openGraph, storeJsonLd } from '@/lib/seo';
import type { AgeGroupSummary, ProductCardData, StorefrontImage } from '@/types/storefront';

export const revalidate = 300;

export async function generateMetadata(): Promise<Metadata> {
  const { storeName } = await getSettings();
  return { alternates: { canonical: '/' }, openGraph: openGraph(storeName, '/') };
}

const CACHE: CachePolicy = { revalidate: 300, tags: ['home', 'products'] };

const PROMISES: { icon: IconName; title: string; text: string }[] = [
  { icon: 'truck', title: 'Nationwide COD', text: 'Pay in cash when your parcel arrives.' },
  { icon: 'check', title: 'Quality checked', text: 'We inspect every item before it ships.' },
  { icon: 'return', title: '7-day returns', text: 'Return your complete order within 7 days.' },
];

function AgeGroupCard({
  ageGroup: { name, slug, ageRangeLabel },
  image,
}: {
  ageGroup: AgeGroupSummary;
  image?: StorefrontImage | null;
}) {
  return (
    <Link href={categoryHref(slug)} className="group block">
      <div className="relative aspect-3/4 overflow-hidden rounded bg-subtle">
        {image && (
          <ProductImage
            src={image.url}
            alt=""
            fill
            sizes="(min-width: 1024px) 25vw, 50vw"
            className="object-cover transition-transform duration-500 group-hover:scale-[1.02]"
          />
        )}
      </div>
      <h3 className="mt-3 heading-sm group-hover:text-gold-text">{name}</h3>
      {ageRangeLabel && <p className="body-sm text-ink-soft">{ageRangeLabel}</p>}
    </Link>
  );
}

function ProductRow({
  title,
  products,
  href,
}: {
  title: string;
  products: ProductCardData[];
  href?: string;
}) {
  if (products.length === 0) return null;
  return (
    <section className="container-page mt-16">
      <div className="mb-5 flex items-baseline justify-between gap-4">
        <h2 className="heading-md">{title}</h2>
        {href && (
          <Link
            href={href}
            aria-label={`View all ${title.toLowerCase()}`}
            className="flex min-h-11 items-center text-sm underline underline-offset-4 hover:text-gold-text"
          >
            View all
          </Link>
        )}
      </div>
      <ProductGrid products={products} />
    </section>
  );
}

export default async function HomePage() {
  const [settings, { ageGroups }, newest, featured] = await Promise.all([
    getSettings(),
    getTaxonomy(),
    getProducts({ limit: 8 }, CACHE),
    getProducts({ featured: true, limit: 4 }, CACHE),
  ]);
  const { storeName, tagline } = settings;
  // Age groups have no picture of their own, so each shows its newest product.
  const pictures = await Promise.all(
    ageGroups.map(async ({ slug }) => {
      const { products } = await getProducts({ ageGroup: slug, limit: 1 }, CACHE);
      return products[0]?.image;
    }),
  );

  return (
    <>
      <JsonLd data={storeJsonLd(settings)} />
      <section className="bg-subtle">
        <div className="container-page flex min-h-[60vh] flex-col items-center justify-center py-16 text-center">
          <h1 className="max-w-3xl display-xl">{tagline ?? storeName}</h1>
          <p className="mt-5 max-w-xl body-base text-ink-soft">
            Curated clothing, footwear and accessories for the whole family, delivered across
            Bangladesh.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/search?sort=newest" className={buttonClass({ size: 'md' })}>
              Shop new arrivals
            </Link>
            {ageGroups.length > 0 && (
              <a href="#generations" className={buttonClass({ variant: 'secondary', size: 'md' })}>
                Explore collection
              </a>
            )}
          </div>
        </div>
      </section>
      {ageGroups.length > 0 && (
        <section id="generations" className="container-page mt-16 scroll-mt-20">
          <h2 className="mb-5 heading-md">Shop by generation</h2>
          <ul className="grid grid-cols-2 gap-x-3 gap-y-6 lg:grid-cols-4 lg:gap-6">
            {ageGroups.map((ageGroup, index) => (
              <li key={ageGroup.id}>
                <AgeGroupCard ageGroup={ageGroup} image={pictures[index]} />
              </li>
            ))}
          </ul>
        </section>
      )}
      <ProductRow title="New arrivals" products={newest.products} href="/search?sort=newest" />
      <ProductRow title="Featured" products={featured.products} />
      <section aria-label="Our promises" className="container-page mt-16">
        <ul className="grid gap-8 border-y border-line py-10 md:grid-cols-3">
          {PROMISES.map(({ icon, title, text }) => (
            <li key={title} className="flex flex-col items-center text-center">
              <Icon name={icon} className="size-7" />
              <h3 className="mt-3 heading-sm">{title}</h3>
              <p className="mt-1 body-sm text-ink-soft">{text}</p>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

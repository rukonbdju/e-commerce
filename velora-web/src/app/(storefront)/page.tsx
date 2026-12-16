import type { Metadata } from 'next';
import Link from 'next/link';
import { JsonLd } from '@/components/storefront/json-ld';
import { ProductGrid } from '@/components/storefront/product-grid';
import { ProductImage } from '@/components/storefront/product-image';
import { buttonClass } from '@/components/ui/button';
import { Icon, type IconName } from '@/components/ui/icons';
import { getProducts, getSettings, getTaxonomy, type CachePolicy } from '@/lib/api-server';
import { formatBDT } from '@/lib/formatters';
import { categoryHref, productHref } from '@/lib/navigation';
import { openGraph, storeJsonLd } from '@/lib/seo';
import type {
  AgeGroupSummary,
  CategoryNode,
  ProductCardData,
  StorefrontImage,
} from '@/types/storefront';

export const revalidate = 300;

export async function generateMetadata(): Promise<Metadata> {
  const { storeName } = await getSettings();
  return { alternates: { canonical: '/' }, openGraph: openGraph(storeName, '/') };
}

const CACHE: CachePolicy = { revalidate: 300, tags: ['home', 'products'] };

const PROMISES: { icon: IconName; title: string; text: string }[] = [
  { icon: 'cash', title: 'Nationwide COD', text: 'Pay in cash when your parcel arrives.' },
  { icon: 'shield', title: 'Quality checked', text: 'We inspect every item before it ships.' },
  { icon: 'return', title: '7-day returns', text: 'Return your complete order within 7 days.' },
];

const STEPS = [
  ['Choose', 'Add what you like to your bag. You don’t need an account.'],
  ['Confirm', 'Tell us where to deliver and check the total, delivery included.'],
  ['Pay at your door', 'Check the parcel when it arrives, then pay the courier in cash.'],
] as const;

/** The large pictures of the hero: up to three products, the first one in front. */
function HeroPictures({ products }: { products: ProductCardData[] }) {
  const [main, ...others] = products;
  if (!main) return null;
  const picture = (product: ProductCardData, sizes: string, preload = false) => (
    <ProductImage
      src={product.image!.url}
      alt=""
      fill
      sizes={sizes}
      preload={preload}
      className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
    />
  );
  return (
    <div
      className={`grid gap-3 md:gap-4 ${others.length > 0 ? 'grid-cols-[2fr_1fr]' : 'mx-auto w-full max-w-md'}`}
    >
      <Link
        href={productHref(main.slug)}
        className="group relative row-span-2 block aspect-4/5 overflow-hidden rounded bg-subtle"
      >
        {picture(main, '(min-width: 1024px) 38vw, 66vw', true)}
        <span className="absolute inset-x-3 bottom-3 flex items-center justify-between gap-3 rounded bg-surface/95 px-4 py-3 md:inset-x-4 md:bottom-4">
          <span className="min-w-0">
            <span className="block truncate body-sm font-medium">{main.name}</span>
            <span className="block price-sm text-ink-soft">{formatBDT(main.effectivePrice)}</span>
          </span>
          <Icon name="arrow" className="transition-transform group-hover:translate-x-1" />
        </span>
      </Link>
      {others.map((product) => (
        <Link
          key={product.id}
          href={productHref(product.slug)}
          aria-label={product.name}
          className="group relative block overflow-hidden rounded bg-subtle"
        >
          {picture(product, '(min-width: 1024px) 19vw, 33vw')}
        </Link>
      ))}
    </div>
  );
}

function Hero({
  title,
  products,
  canExplore,
}: {
  title: string;
  products: ProductCardData[];
  canExplore: boolean;
}) {
  const hasPictures = products.length > 0;
  return (
    <section className="bg-linear-to-br from-subtle via-subtle to-sand">
      <div
        className={`container-page grid items-center gap-10 py-10 md:py-16 ${
          hasPictures ? 'lg:grid-cols-[5fr_6fr] lg:gap-16' : 'min-h-[60vh] text-center'
        }`}
      >
        <div className={hasPictures ? '' : 'mx-auto max-w-3xl'}>
          <h1 className="display-xl text-balance">{title}</h1>
          <p
            className={`mt-5 max-w-md text-base leading-relaxed text-ink-soft md:text-lg ${hasPictures ? '' : 'mx-auto'}`}
          >
            Curated clothing, footwear and accessories for the whole family, delivered across
            Bangladesh.
          </p>
          <div className={`mt-8 flex flex-wrap gap-3 ${hasPictures ? '' : 'justify-center'}`}>
            <Link
              href="/search?sort=newest"
              className={`${buttonClass({ size: 'md' })} max-sm:w-full`}
            >
              Shop new arrivals
            </Link>
            {canExplore && (
              <a
                href="#generations"
                className={`${buttonClass({ variant: 'secondary', size: 'md' })} max-sm:w-full`}
              >
                Explore collection
              </a>
            )}
          </div>
        </div>
        <HeroPictures products={products} />
      </div>
    </section>
  );
}

function Promises() {
  return (
    <section aria-label="Our promises" className="border-b border-line bg-surface">
      <ul className="container-page grid divide-line py-2 max-md:divide-y md:grid-cols-3 md:divide-x md:py-6">
        {PROMISES.map(({ icon, title, text }) => (
          <li
            key={title}
            className="flex items-center gap-4 py-4 md:justify-center md:px-6 md:py-1"
          >
            <span className="grid size-11 shrink-0 place-items-center rounded-full bg-subtle text-gold-text">
              <Icon name={icon} />
            </span>
            <span>
              <span className="block text-[0.9375rem] font-semibold">{title}</span>
              <span className="block body-sm text-ink-soft">{text}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function SectionHeading({ title, href }: { title: string; href?: string }) {
  return (
    <div className="mb-7 flex items-end justify-between gap-4">
      <h2 className="heading-md">{title}</h2>
      {href && (
        <Link
          href={href}
          aria-label={`View all ${title.toLowerCase()}`}
          className="group flex min-h-11 shrink-0 items-center gap-2 text-sm font-medium hover:text-gold-text"
        >
          View all
          <Icon name="arrow" className="size-4 transition-transform group-hover:translate-x-1" />
        </Link>
      )}
    </div>
  );
}

function AgeGroupCard({
  ageGroup: { name, slug, ageRangeLabel },
  image,
}: {
  ageGroup: AgeGroupSummary;
  image?: StorefrontImage | null;
}) {
  return (
    <Link
      href={categoryHref(slug)}
      className={`group relative flex aspect-3/4 flex-col justify-end overflow-hidden rounded ${
        image ? 'text-white' : 'bg-linear-to-br from-subtle to-sand'
      }`}
    >
      {image ? (
        <>
          <ProductImage
            src={image.url}
            alt=""
            fill
            sizes="(min-width: 1024px) 25vw, 50vw"
            className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
          />
          <span className="absolute inset-0 bg-linear-to-t from-ink/85 via-ink/25 to-transparent" />
        </>
      ) : (
        // Until the group has a product with a photo.
        <span
          aria-hidden
          className="absolute top-2 right-4 font-display text-[7rem] leading-none text-gold/50 transition-transform duration-700 group-hover:-translate-y-1 lg:text-[11rem]"
        >
          {name.charAt(0)}
        </span>
      )}
      <div className="relative flex items-end justify-between gap-2 p-4 lg:p-6">
        <div>
          <h3 className="heading-md">{name}</h3>
          {ageRangeLabel && <p className="mt-1 body-sm opacity-90">{ageRangeLabel}</p>}
        </div>
        <Icon name="arrow" className="mb-1 transition-transform group-hover:translate-x-1" />
      </div>
    </Link>
  );
}

function CategoryCard({
  category: { name, slug, imageUrl, children },
}: {
  category: CategoryNode;
}) {
  return (
    <Link
      href={categoryHref(slug)}
      className="group flex h-full items-center gap-5 rounded border border-line bg-surface p-4 transition-colors hover:border-ink"
    >
      <span className="relative size-20 shrink-0 overflow-hidden rounded bg-subtle">
        {imageUrl ? (
          <ProductImage src={imageUrl} alt="" fill sizes="80px" className="object-cover" />
        ) : (
          <span
            aria-hidden
            className="grid size-full place-items-center bg-linear-to-br from-subtle to-sand font-display text-4xl text-gold-dark"
          >
            {name.charAt(0)}
          </span>
        )}
      </span>
      <div className="min-w-0 grow">
        <h3 className="heading-sm">{name}</h3>
        <p className="mt-0.5 line-clamp-2 body-sm text-ink-soft">
          {children.length > 0 ? children.map((child) => child.name).join(', ') : 'Shop now'}
        </p>
      </div>
      <Icon name="arrow" className="mr-1 transition-transform group-hover:translate-x-1" />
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
    <section className="container-page mt-20">
      <SectionHeading title={title} href={href} />
      <ProductGrid products={products} />
    </section>
  );
}

function HowItWorks() {
  return (
    <section aria-labelledby="how-heading" className="container-page mt-20">
      <div className="rounded bg-ink px-6 py-12 text-canvas md:px-12 md:py-16">
        <p className="label-micro text-gold">Cash on Delivery</p>
        <h2 id="how-heading" className="mt-2 heading-md">
          Order now, pay at your door
        </h2>
        <ol className="mt-10 grid gap-8 md:grid-cols-3 md:gap-12">
          {STEPS.map(([title, text], index) => (
            <li key={title} className="border-t border-canvas/25 pt-5">
              <span aria-hidden className="font-display text-4xl text-gold">
                {index + 1}
              </span>
              <h3 className="mt-2 heading-sm">{title}</h3>
              <p className="mt-1.5 body-base text-canvas/75">{text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export default async function HomePage() {
  const [settings, { ageGroups, categories }, newest, featured] = await Promise.all([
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
  const pictured = [
    ...new Map(
      [...featured.products, ...newest.products]
        .filter(({ image, inStock }) => image && inStock)
        .map((product) => [product.id, product]),
    ).values(),
  ];
  // Two of them would leave a hole in the grid.
  const heroProducts = pictured.slice(0, pictured.length >= 3 ? 3 : 1);
  // In a small shop the same products would show twice in a row.
  const newestIds = new Set(newest.products.map(({ id }) => id));
  const showFeatured =
    newest.products.length > 4 || featured.products.some(({ id }) => !newestIds.has(id));

  return (
    <>
      <JsonLd data={storeJsonLd(settings)} />
      <Hero
        title={tagline ?? storeName}
        products={heroProducts}
        canExplore={ageGroups.length > 0}
      />
      <Promises />
      {ageGroups.length > 0 && (
        <section id="generations" className="container-page mt-16 scroll-mt-20 md:mt-20">
          <SectionHeading title="Shop by generation" />
          <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-6">
            {ageGroups.map((ageGroup, index) => (
              <li key={ageGroup.id}>
                <AgeGroupCard ageGroup={ageGroup} image={pictures[index]} />
              </li>
            ))}
          </ul>
        </section>
      )}
      <ProductRow title="New arrivals" products={newest.products} href="/search?sort=newest" />
      {categories.length > 1 && (
        <section className="container-page mt-20">
          <SectionHeading title="Shop by category" />
          <ul className="grid gap-3 md:grid-cols-2 lg:grid-cols-3 lg:gap-6">
            {categories.slice(0, 6).map((category) => (
              <li key={category.id}>
                <CategoryCard category={category} />
              </li>
            ))}
          </ul>
        </section>
      )}
      {showFeatured && <ProductRow title="Featured" products={featured.products} />}
      <HowItWorks />
    </>
  );
}

import type { Metadata } from 'next';
import Link from 'next/link';
import { BannerSlider } from '@/components/storefront/banner-slider';
import { JsonLd } from '@/components/storefront/json-ld';
import { ProductGrid } from '@/components/storefront/product-grid';
import { NoPhoto, ProductImage } from '@/components/storefront/product-image';
import { Icon, type IconName } from '@/components/ui/icons';
import {
  getBanners,
  getProducts,
  getSettings,
  getTaxonomy,
  type CachePolicy,
} from '@/lib/api-server';
import { categoryHref } from '@/lib/navigation';
import { openGraph, storeJsonLd } from '@/lib/seo';
import type { CategoryNode, ProductCardData } from '@/types/storefront';

export const revalidate = 300;

export async function generateMetadata(): Promise<Metadata> {
  const { storeName } = await getSettings();
  return { alternates: { canonical: '/' }, openGraph: openGraph(storeName, '/') };
}

const CACHE: CachePolicy = { revalidate: 300, tags: ['home', 'products'] };

/** Products in one row on a wide screen. */
const ROW = 4;

const PROMISES: { icon: IconName; title: string; text: string }[] = [
  { icon: 'cash', title: 'Nationwide COD', text: 'Pay in cash when your parcel arrives.' },
  { icon: 'shield', title: 'Quality checked', text: 'We inspect every item before it ships.' },
  { icon: 'return', title: '7-day returns', text: 'Return your complete order within 7 days.' },
];

function Promises() {
  return (
    <section aria-label="Our promises" className="mt-10 border-y border-line bg-surface">
      <ul className="container-page grid gap-x-6 gap-y-2 py-4 md:grid-cols-3">
        {PROMISES.map(({ icon, title, text }) => (
          <li key={title} className="flex items-center gap-3 md:justify-center">
            <Icon name={icon} className="shrink-0 text-gold-text" />
            <p className="body-sm text-ink-soft">
              <span className="font-semibold text-ink">{title}.</span> {text}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function SectionHeading({ title, href }: { title: string; href?: string }) {
  return (
    <div className="mb-5 flex items-end justify-between gap-4">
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

function CategoryTile({
  category: { name, slug },
  imageUrl,
}: {
  category: CategoryNode;
  imageUrl?: string;
}) {
  return (
    <Link href={categoryHref(slug)} className="group block text-center">
      <span className="relative block aspect-square overflow-hidden rounded bg-subtle">
        {imageUrl ? (
          <ProductImage
            src={imageUrl}
            alt=""
            fill
            sizes="(min-width: 1024px) 176px, 144px"
            className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
          />
        ) : (
          <NoPhoto />
        )}
      </span>
      <span className="mt-2.5 block text-sm font-medium group-hover:text-gold-text md:text-base">
        {name}
      </span>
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
    <section className="container-page mt-12 md:mt-14">
      <SectionHeading title={title} href={href} />
      <ProductGrid products={products} />
    </section>
  );
}

/** The top level categories that have products, each with its newest ones. */
async function getShelves(categories: CategoryNode[]) {
  const shelves = await Promise.all(
    categories.map(async (category) => {
      const { products } = await getProducts({ category: category.slug, limit: ROW }, CACHE);
      return { category, products };
    }),
  );
  return shelves.filter(({ products }) => products.length > 0);
}

export default async function HomePage() {
  const [settings, banners, { categories }, newest, onSale, featured] = await Promise.all([
    getSettings(),
    getBanners(),
    getTaxonomy(),
    getProducts({ limit: 2 * ROW }, CACHE),
    getProducts({ onSale: true, limit: ROW }, CACHE),
    getProducts({ featured: true, limit: ROW }, CACHE),
  ]);
  const shelves = await getShelves(categories);
  // In a small shop the same products would show twice in a row.
  const newestIds = new Set(newest.products.map(({ id }) => id));
  const showFeatured =
    newest.products.length > ROW || featured.products.some(({ id }) => !newestIds.has(id));

  return (
    <>
      <JsonLd data={storeJsonLd(settings)} />
      <h1 className="sr-only">{settings.storeName}</h1>
      <BannerSlider banners={banners} />
      {shelves.length > 0 && (
        <section className="container-page mt-8">
          <SectionHeading title="Shop by category" />
          <ul className="scroll-strip flex gap-3 md:gap-5">
            {shelves.map(({ category, products }) => (
              <li key={category.id} className="w-28 shrink-0 md:w-36 lg:w-44">
                <CategoryTile
                  category={category}
                  imageUrl={category.imageUrl ?? products[0]?.image?.url}
                />
              </li>
            ))}
          </ul>
        </section>
      )}
      <Promises />
      <ProductRow title="New arrivals" products={newest.products} href="/search?sort=newest" />
      <ProductRow title="On sale" products={onSale.products} href="/search?onSale=true" />
      {showFeatured && <ProductRow title="Featured" products={featured.products} />}
      {shelves
        .filter(({ products }) => products.length === ROW)
        .slice(0, 4)
        .map(({ category: { id, name, slug }, products }) => (
          <ProductRow key={id} title={name} products={products} href={categoryHref(slug)} />
        ))}
    </>
  );
}

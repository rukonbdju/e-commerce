import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Breadcrumbs } from '@/components/storefront/breadcrumbs';
import { ProductView } from '@/components/storefront/product-view';
import { Accordion } from '@/components/ui/accordion';
import { getProduct, getSettings, getTaxonomy } from '@/lib/api-server';
import { formatBDT } from '@/lib/formatters';
import { categoryHref, categoryPath } from '@/lib/navigation';
import type { ProductDetail } from '@/types/storefront';

export const revalidate = 60;

// Each page is rendered on its first visit and then cached.
export const generateStaticParams = () => [];

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const product = await getProduct((await params).slug);
  if (!product) return { title: 'Product not found' };
  const { name, slug, metaTitle, metaDescription, shortDescription } = product;
  return {
    title: metaTitle ?? name,
    description:
      metaDescription ??
      [`Buy ${name} online in Bangladesh with Cash on Delivery.`, shortDescription]
        .filter(Boolean)
        .join(' '),
    alternates: { canonical: `/products/${slug}` },
  };
}

function Details({ product: { description, attributes, brand } }: { product: ProductDetail }) {
  const rows = [...attributes, ...(brand ? [{ key: 'Brand', value: brand.name }] : [])];
  return (
    <Accordion title="Product details & material" defaultOpen>
      <p className="whitespace-pre-line">{description}</p>
      {rows.length > 0 && (
        <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5">
          {rows.map(({ key, value }) => (
            <div key={key} className="contents">
              <dt className="font-medium text-ink">{key}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      )}
    </Accordion>
  );
}

export default async function ProductPage({ params }: Props) {
  const { slug } = await params;
  const [product, taxonomy, { freeDeliveryThreshold }] = await Promise.all([
    getProduct(slug),
    getTaxonomy(),
    getSettings(),
  ]);
  if (!product) notFound();
  const parents = categoryPath(taxonomy.categories, product.category.slug);

  return (
    <div className="container-page py-4">
      <Breadcrumbs
        links={parents.map((category) => ({
          label: category.name,
          href: categoryHref(category.slug),
        }))}
        current={product.name}
      />
      <div className="mt-2">
        {/* The key resets the chosen color and size when another product opens. */}
        <ProductView key={product.id} product={product}>
          <Details product={product} />
          <Accordion title="Delivery charges & COD info">
            <p>
              We deliver all over Bangladesh. You pay in cash when the parcel arrives, and the
              delivery charge for your area is shown at checkout before you order.
              {freeDeliveryThreshold !== null &&
                ` Delivery is free for orders over ${formatBDT(freeDeliveryThreshold)}.`}
            </p>
          </Accordion>
          <Accordion title="Return & exchange policy">
            <p>
              Check your parcel at the doorstep before you pay. You can also return your complete
              order within 7 days of delivery.{' '}
              <Link href="/return-policy" className="text-ink underline underline-offset-4">
                Read the full policy
              </Link>
            </p>
          </Accordion>
        </ProductView>
      </div>
    </div>
  );
}

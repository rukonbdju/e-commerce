import Link from 'next/link';
import type { ReactNode } from 'react';
import { discountPercent } from '@/lib/formatters';
import { productHref } from '@/lib/navigation';
import type { ProductCardData } from '@/types/storefront';
import { ColorDots } from './color-swatch';
import { Price } from './price';
import { NoPhoto, ProductImage } from './product-image';

// The widths of `product-grid` columns.
const SIZES = '(min-width: 1360px) 302px, (min-width: 1024px) 25vw, (min-width: 768px) 33vw, 50vw';

function CardBadge({ product: { inStock, price, salePrice } }: { product: ProductCardData }) {
  const className = 'absolute top-3 left-3 rounded-full px-2.5 py-1 label-micro text-[0.6875rem]';
  if (!inStock) return <span className={`${className} bg-ink-soft text-white`}>Sold out</span>;
  if (salePrice === null) return null;
  const percent = discountPercent(price, salePrice);
  return (
    <span className={`${className} bg-ink text-canvas`}>
      {percent > 0 ? `Sale -${percent}%` : 'Sale'}
    </span>
  );
}

export function ProductCard({
  product,
  action,
  preload,
}: {
  product: ProductCardData;
  /** Goes in the top right corner, such as a `WishlistButton`. */
  action?: ReactNode;
  /** For cards in view when the page loads. */
  preload?: boolean;
}) {
  const { name, slug, image, hoverImage, price, salePrice, colors } = product;
  return (
    <article className="group relative">
      <div className="relative aspect-3/4 overflow-hidden rounded bg-subtle">
        {image && (
          <ProductImage
            src={image.url}
            alt={image.altText ?? name}
            fill
            sizes={SIZES}
            preload={preload}
            className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
          />
        )}
        {hoverImage && (
          <ProductImage
            src={hoverImage.url}
            alt=""
            fill
            sizes={SIZES}
            // Not displayed on touch screens, so they do not download it.
            className="hidden object-cover opacity-0 transition-opacity duration-500 group-hover:opacity-100 pointer-fine:block"
          />
        )}
        {!image && <NoPhoto />}
        <CardBadge product={product} />
      </div>
      <div className="mt-3.5 space-y-1.5">
        <h3 className="line-clamp-2 body-base leading-snug font-medium transition-colors group-hover:text-gold-text">
          {/* The link covers the whole card. */}
          <Link href={productHref(slug)} className="after:absolute after:inset-0">
            {name}
          </Link>
        </h3>
        <Price price={price} salePrice={salePrice} />
        <ColorDots colors={colors} />
      </div>
      {action && <div className="absolute top-0 right-0">{action}</div>}
    </article>
  );
}

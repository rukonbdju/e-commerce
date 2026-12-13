import Link from 'next/link';
import type { ReactNode } from 'react';
import { discountPercent } from '@/lib/formatters';
import type { ProductCardData, StorefrontImage } from '@/types/storefront';
import { ColorDots } from './color-swatch';
import { Price } from './price';
import { ProductImage } from './product-image';

// The widths of `product-grid` columns.
const SIZES = '(min-width: 1360px) 302px, (min-width: 1024px) 25vw, (min-width: 768px) 33vw, 50vw';

function CardBadge({ product: { inStock, price, salePrice } }: { product: ProductCardData }) {
  const className = 'absolute top-2 left-2 rounded-full px-2.5 py-1 label-micro';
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
  hoverImage,
  action,
  preload,
}: {
  product: ProductCardData;
  /** Replaces the main image on hover. */
  hoverImage?: StorefrontImage;
  /** Goes in the top right corner, such as a `WishlistButton`. */
  action?: ReactNode;
  /** For cards in view when the page loads. */
  preload?: boolean;
}) {
  const { name, slug, image, price, salePrice, colors } = product;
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
            className="object-cover"
          />
        )}
        {hoverImage && (
          <ProductImage
            src={hoverImage.url}
            alt=""
            fill
            sizes={SIZES}
            // Not displayed on touch screens, so they do not download it.
            className="hidden object-cover opacity-0 transition-opacity duration-300 group-hover:opacity-100 pointer-fine:block"
          />
        )}
        <CardBadge product={product} />
      </div>
      <div className="mt-3 space-y-1.5">
        <h3 className="line-clamp-2 body-sm">
          {/* The link covers the whole card. */}
          <Link href={`/products/${slug}`} className="after:absolute after:inset-0">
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

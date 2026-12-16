'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Icon, type IconName } from '@/components/ui/icons';
import { Rating } from '@/components/ui/rating';
import { useAction } from '@/hooks/use-api';
import { api, ApiError } from '@/lib/api-client';
import { addToCart } from '@/lib/cart';
import { discountPercent, formatBDT } from '@/lib/formatters';
import {
  cheapestVariant,
  findVariant,
  initialColorId,
  sizeForColor,
  stockText,
} from '@/lib/variants';
import { setCartDrawer } from '@/store/cart';
import { showToast } from '@/store/toast';
import type { ProductDetail, StorefrontVariant } from '@/types/storefront';
import { Price } from './price';
import { ProductGallery } from './product-gallery';
import { SizeGuideModal } from './size-guide-modal';
import { VariantSelector } from './variant-selector';
import { WishlistHeart } from './wishlist-heart';

/** The page may be a minute old, so this fetches the current prices and stock. */
function useLiveVariants({ slug, variants }: ProductDetail): StorefrontVariant[] {
  const [live, setLive] = useState(variants);
  useEffect(() => {
    let current = true;
    api.get<ProductDetail>(`/products/${slug}`).then(
      ({ data }) => current && setLive(data.variants),
      (error: unknown) => {
        // Unpublished a moment ago. For other errors the page's own stock will do.
        if (!current || !(error instanceof ApiError) || error.status !== 404) return;
        setLive((previous) =>
          previous.map((variant) => ({ ...variant, inStock: false, stockQuantity: 0 })),
        );
      },
    );
    return () => {
      current = false;
    };
  }, [slug]);
  return live;
}

const PROMISES: [IconName, string, string][] = [
  ['cash', 'Pay on delivery', 'Cash to the courier'],
  ['truck', 'Nationwide', 'We deliver everywhere'],
  ['return', '7-day returns', 'For complete orders'],
];

function Promises() {
  return (
    <ul className="mt-6 grid grid-cols-3 divide-x divide-line rounded border border-line bg-surface py-4 text-center">
      {PROMISES.map(([icon, title, text]) => (
        <li key={title} className="px-2">
          <Icon name={icon} className="mx-auto text-gold-text" />
          <p className="mt-2 text-xs font-semibold">{title}</p>
          <p className="mt-0.5 text-xs font-normal text-ink-soft max-sm:hidden">{text}</p>
        </li>
      ))}
    </ul>
  );
}

export function ProductView({
  product,
  children,
}: {
  product: ProductDetail;
  /** Goes below the button, such as the product details. */
  children?: ReactNode;
}) {
  const { name, images, sizeGuide, averageRating, reviewCount } = product;
  const variants = useLiveVariants(product);
  const [colorId, setColorId] = useState(() => initialColorId(variants, images));
  const [chosenSizeId, setSizeId] = useState<number | null>(null);
  const [needsSize, setNeedsSize] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const { busy, run } = useAction();

  // Drops a size that the color does not have, or that just sold out.
  const sizeId = sizeForColor(variants, colorId, chosenSizeId);
  const selected = findVariant(variants, colorId, sizeId);
  const shown = selected ?? cheapestVariant(variants, colorId);
  const soldOut = variants.every(({ inStock }) => !inStock);
  const percentOff =
    shown && shown.salePrice !== null ? discountPercent(shown.price, shown.salePrice) : 0;

  async function addToBag() {
    if (!selected) {
      setNeedsSize(true);
      return;
    }
    const error = await run(() => addToCart(selected));
    if (error) showToast(error.message, 'error');
    else setCartDrawer(true);
  }

  const addButton = (className: string, label: string) => (
    <Button
      size="md"
      disabled={soldOut}
      loading={busy}
      onClick={() => void addToBag()}
      className={className}
    >
      {soldOut ? 'Out of Stock' : label}
    </Button>
  );

  return (
    <div className="lg:grid lg:grid-cols-[58fr_42fr] lg:items-start lg:gap-12">
      <div className="min-w-0 lg:sticky lg:top-24">
        <ProductGallery images={images} productName={name} colorId={colorId} />
      </div>
      <div className="mt-6 lg:mt-0">
        <div className="flex items-start justify-between gap-3">
          <h1 className="heading-lg">{name}</h1>
          <WishlistHeart productId={product.id} productName={name} />
        </div>
        {shown && (
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1">
            <Price price={shown.price} salePrice={shown.salePrice} size="lg" />
            {percentOff > 0 && (
              <span className="rounded-full bg-danger/10 px-2.5 py-1 text-xs font-semibold text-danger">
                {percentOff}% off
              </span>
            )}
            {reviewCount > 0 && <Rating value={averageRating} count={reviewCount} />}
          </div>
        )}
        <p className="mt-2 body-sm text-ink-soft">VAT included · Cash on Delivery only</p>
        <div className="mt-6 border-t border-line pt-6">
          <VariantSelector
            variants={variants}
            colorId={colorId}
            sizeId={sizeId}
            onColorChange={setColorId}
            onSizeChange={(id) => {
              setSizeId(id);
              setNeedsSize(false);
            }}
            sizeGuide={
              sizeGuide && (
                <Button variant="link" onClick={() => setGuideOpen(true)}>
                  Size guide
                </Button>
              )
            }
          />
          <div aria-live="polite" className="mt-4 min-h-5 text-sm font-medium">
            {selected && <p className="text-success">{stockText(selected)}</p>}
            {soldOut && <p className="text-danger">Out of Stock</p>}
            {needsSize && !selected && !soldOut && (
              <p className="text-danger">Please select an available size.</p>
            )}
            {selected && (
              <p className="mt-0.5 text-xs font-normal text-ink-soft">SKU: {selected.sku}</p>
            )}
          </div>
        </div>
        {addButton('mt-4 min-h-14! w-full max-lg:hidden', 'Add to Bag')}
        <Promises />
        {children && <div className="mt-6 border-t border-line">{children}</div>}
      </div>
      <div className="sticky bottom-0 z-30 -mx-4 mt-6 border-t border-line bg-canvas/95 p-4 shadow-[0_-8px_24px_-12px_rgb(26_26_26/0.2)] backdrop-blur md:-mx-6 md:px-6 lg:hidden">
        {needsSize && !selected && !soldOut && (
          <p className="mb-2 text-center text-sm text-danger">Please select an available size.</p>
        )}
        {addButton(
          'w-full',
          shown ? `Add to Bag — ${formatBDT(shown.effectivePrice)}` : 'Add to Bag',
        )}
      </div>
      {sizeGuide && guideOpen && (
        <SizeGuideModal guide={sizeGuide} onClose={() => setGuideOpen(false)} />
      )}
    </div>
  );
}

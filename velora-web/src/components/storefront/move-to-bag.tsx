'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { FormError } from '@/components/ui/form-error';
import { LoadError } from '@/components/ui/load-error';
import { Modal } from '@/components/ui/modal';
import { Skeleton } from '@/components/ui/skeleton';
import { useAction, useQuery } from '@/hooks/use-api';
import { addToCart } from '@/lib/cart';
import { findVariant, initialColorId, sizeForColor, stockText } from '@/lib/variants';
import { setWishlisted } from '@/lib/wishlist';
import { setCartDrawer } from '@/store/cart';
import type { ProductDetail, Summary } from '@/types/storefront';
import { VariantSelector } from './variant-selector';

/** Asks for the color and size, then moves the product from the wishlist to the bag. */
export function MoveToBag({ product, onClose }: { product: Summary; onClose: () => void }) {
  const { data, error, loading, reload } = useQuery<ProductDetail>(`/products/${product.slug}`);
  return (
    <Modal title={product.name} onClose={onClose}>
      {data ? (
        <Choice product={data} onClose={onClose} />
      ) : loading ? (
        <Skeleton className="h-56" />
      ) : (
        <LoadError error={error} onRetry={reload} />
      )}
    </Modal>
  );
}

function Choice({
  product: { id, variants, images },
  onClose,
}: {
  product: ProductDetail;
  onClose: () => void;
}) {
  const [colorId, setColorId] = useState(() => initialColorId(variants, images));
  const [chosenSizeId, setSizeId] = useState<number | null>(null);
  const [needsSize, setNeedsSize] = useState(false);
  const { busy, error, run } = useAction();
  const sizeId = sizeForColor(variants, colorId, chosenSizeId);
  const selected = findVariant(variants, colorId, sizeId);

  async function move() {
    if (!selected) {
      setNeedsSize(true);
      return;
    }
    if (await run(() => addToCart(selected))) return;
    onClose();
    setCartDrawer(true);
    // It is in the bag, which is what matters; if this fails, it just stays on the list.
    await setWishlisted(id, false).catch(() => {});
  }

  return (
    <div className="space-y-4">
      <VariantSelector
        variants={variants}
        colorId={colorId}
        sizeId={sizeId}
        onColorChange={setColorId}
        onSizeChange={(size) => {
          setSizeId(size);
          setNeedsSize(false);
        }}
      />
      <div aria-live="polite" className="min-h-5 text-sm">
        {selected && <p className="text-success">{stockText(selected)}</p>}
        {needsSize && !selected && <p className="text-danger">Please select an available size.</p>}
      </div>
      <FormError error={error} />
      <Button size="md" loading={busy} onClick={() => void move()} className="w-full">
        Move to bag
      </Button>
    </div>
  );
}

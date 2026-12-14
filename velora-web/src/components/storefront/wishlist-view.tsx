'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Button, buttonClass } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { LoadError } from '@/components/ui/load-error';
import { Skeleton } from '@/components/ui/skeleton';
import { useQuery } from '@/hooks/use-api';
import { useWishlist } from '@/store/wishlist';
import type { ProductCardData } from '@/types/storefront';
import { MoveToBag } from './move-to-bag';
import { ProductCard } from './product-card';
import { WishlistHeart } from './wishlist-heart';

export function WishlistView() {
  const { data, error, loading, reload } = useQuery<ProductCardData[]>('/wishlist');
  const changes = useWishlist((state) => state.changes);
  const [moving, setMoving] = useState<ProductCardData | null>(null);

  if (error && !loading) return <LoadError error={error} onRetry={reload} />;
  if (!data) return <Skeleton className="h-96" />;
  // Products leave the page as soon as their heart is cleared.
  const products = data.filter(({ id }) => changes[id] !== false);

  return (
    <>
      {products.length === 0 ? (
        <EmptyState
          icon="heart"
          title="Your wishlist is empty"
          action={
            <Link href="/" className={buttonClass({ size: 'md' })}>
              Start shopping
            </Link>
          }
        >
          Tap the heart on a product to save it here.
        </EmptyState>
      ) : (
        <ul className="product-grid lg:grid-cols-3!">
          {products.map((product) => (
            <li key={product.id} className="flex flex-col justify-between gap-3">
              <ProductCard
                product={product}
                action={<WishlistHeart productId={product.id} productName={product.name} />}
              />
              <Button
                variant="secondary"
                size="md"
                disabled={!product.inStock}
                aria-label={
                  product.inStock
                    ? `Move ${product.name} to bag`
                    : `${product.name} is out of stock`
                }
                onClick={() => setMoving(product)}
                className="w-full px-2!"
              >
                {product.inStock ? 'Move to bag' : 'Out of stock'}
              </Button>
            </li>
          ))}
        </ul>
      )}
      {moving && <MoveToBag product={moving} onClose={() => setMoving(null)} />}
    </>
  );
}

import type { ProductCardData } from '@/types/storefront';
import { ProductCard } from './product-card';
import { WishlistHeart } from './wishlist-heart';

export function ProductGrid({
  products,
  preloadCount = 0,
  className = '',
}: {
  products: ProductCardData[];
  /** How many images are in view when the page loads. */
  preloadCount?: number;
  className?: string;
}) {
  return (
    <ul className={`product-grid ${className}`}>
      {products.map((product, index) => (
        <li key={product.id}>
          <ProductCard
            product={product}
            action={<WishlistHeart productId={product.id} productName={product.name} />}
            preload={index < preloadCount}
          />
        </li>
      ))}
    </ul>
  );
}

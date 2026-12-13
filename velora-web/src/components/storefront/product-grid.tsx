import type { ProductCardData } from '@/types/storefront';
import { ProductCard } from './product-card';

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
          <ProductCard product={product} preload={index < preloadCount} />
        </li>
      ))}
    </ul>
  );
}

import type { StorefrontColor, StorefrontImage, StorefrontVariant } from '@/types/storefront';

const LOW_STOCK = 10;

/** The product's colors, each once. */
export function colorsOf(variants: StorefrontVariant[]): StorefrontColor[] {
  return [...new Map(variants.map(({ color }) => [color.id, color])).values()];
}

/** The product's sizes in all colors, each once, smallest first. */
export function sizesOf(variants: StorefrontVariant[]): StorefrontVariant['size'][] {
  return [...new Map(variants.map(({ size }) => [size.id, size])).values()].sort(
    (a, b) => a.sortOrder - b.sortOrder,
  );
}

export const findVariant = (
  variants: StorefrontVariant[],
  colorId: number | null,
  sizeId: number | null,
) => variants.find(({ color, size }) => color.id === colorId && size.id === sizeId);

/** The color of the main image if it can be bought, otherwise the first that can. */
export function initialColorId(
  variants: StorefrontVariant[],
  images: StorefrontImage[],
): number | null {
  const available = variants.filter(({ inStock }) => inStock);
  const pictured = available.find(({ color }) => color.id === images[0]?.colorId);
  return (pictured ?? available[0] ?? variants[0])?.color.id ?? null;
}

/** Keeps the size if the color has it in stock, and picks the only size there is. */
export function sizeForColor(
  variants: StorefrontVariant[],
  colorId: number | null,
  sizeId: number | null,
): number | null {
  const sizes = sizesOf(variants);
  const wanted = sizes.length === 1 ? sizes[0]!.id : sizeId;
  return findVariant(variants, colorId, wanted)?.inStock ? wanted : null;
}

/** What to show before a size is chosen: the cheapest variant of the color. */
export function cheapestVariant(variants: StorefrontVariant[], colorId: number | null) {
  const inColor = variants.filter(({ color }) => color.id === colorId);
  return inColor.reduce<StorefrontVariant | undefined>(
    (best, variant) => (best && best.effectivePrice <= variant.effectivePrice ? best : variant),
    undefined,
  );
}

export function stockText({ inStock, stockQuantity }: StorefrontVariant): string {
  if (!inStock) return 'Out of Stock';
  return stockQuantity <= LOW_STOCK ? `In Stock — Only ${stockQuantity} left` : 'In Stock';
}

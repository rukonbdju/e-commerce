import type { Category, Color, ProductImage, Size, SizeGuide } from '@/types/catalog';

/** Where to go after logging in: only pages of the admin area. */
export function safeAdminPath(next: string | undefined): string {
  const base = 'http://admin.invalid';
  const url = next && URL.canParse(next, base) ? new URL(next, base) : null;
  const isAdminPage =
    url?.origin === base && /^\/admin(\/|$)/.test(url.pathname) && url.pathname !== '/admin/login';
  return isAdminPage ? url.pathname + url.search : '/admin';
}

export interface CategoryNode extends Category {
  depth: number;
}

/** Orders categories as a tree, each followed by its subcategories. */
export function flattenCategories(
  categories: readonly Category[],
  parentId: number | null = null,
  depth = 0,
): CategoryNode[] {
  return categories
    .filter((category) => category.parentId === parentId)
    .flatMap((category) => [
      { ...category, depth },
      ...flattenCategories(categories, category.id, depth + 1),
    ]);
}

export const categoryOptions = (categories: readonly Category[]) =>
  flattenCategories(categories).map(({ id, name, depth }) => ({
    value: id,
    label: `${'— '.repeat(depth)}${name}`,
  }));

export const subtreeIds = (categories: readonly Category[], id: number): Set<number> =>
  new Set([id, ...flattenCategories(categories, id).map((category) => category.id)]);

export interface VariantPair {
  color: Color;
  size: Size;
  sku: string;
}

const skuPart = (name: string, fallback: string) =>
  name.toUpperCase().replace(/[^A-Z0-9]/g, '') || fallback;

/** Every chosen color and size the product does not have yet, with a suggested SKU. */
export function missingVariants(
  product: { id: number; slug: string },
  colors: readonly Color[],
  sizes: readonly Size[],
  existing: readonly { colorId: number; sizeId: number }[],
): VariantPair[] {
  const taken = new Set(existing.map(({ colorId, sizeId }) => `${colorId}-${sizeId}`));
  const initials = product.slug
    .split('-')
    .map((word) => word.charAt(0))
    .join('')
    .slice(0, 8);
  const prefix = `${initials.toUpperCase()}${product.id}`;
  return colors.flatMap((color) =>
    sizes
      .filter((size) => !taken.has(`${color.id}-${size.id}`))
      .map((size) => ({
        color,
        size,
        sku: `${prefix}-${skuPart(color.name, `C${color.id}`)}-${skuPart(size.name, `S${size.id}`)}`,
      })),
  );
}

/** The images whose `sortOrder` must change to move one from index `from` to `to`. */
export function moveImage(
  images: readonly ProductImage[],
  from: number,
  to: number,
): Pick<ProductImage, 'id' | 'sortOrder'>[] {
  if (from === to || !images[from] || !images[to]) return [];
  const ordered = images.toSpliced(from, 1).toSpliced(to, 0, images[from]);
  return ordered
    .map(({ id }, sortOrder) => ({ id, sortOrder }))
    .filter(({ sortOrder }, index) => ordered[index]!.sortOrder !== sortOrder);
}

export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

/** Why the API would reject this file, or null. */
export function checkImageFile({ type, size }: File): string | null {
  if (!IMAGE_TYPES.includes(type)) return 'Only JPG, PNG and WebP images are allowed.';
  if (size > MAX_IMAGE_BYTES) return 'Each image can be up to 5 MB.';
  return null;
}

export function cleanSizeGuide(guide: SizeGuide | null): SizeGuide | null {
  if (!guide) return null;
  return {
    columns: guide.columns.map((column) => column.trim()),
    rows: guide.rows
      .map((row) => row.map((cell) => cell.trim()))
      .filter((row) => row.some(Boolean)),
    note: guide.note?.trim() || undefined,
  };
}

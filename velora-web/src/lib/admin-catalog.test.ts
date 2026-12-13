import { describe, expect, it } from 'vitest';
import type { Category, Color, ProductImage, Size } from '@/types/catalog';
import {
  checkImageFile,
  cleanSizeGuide,
  flattenCategories,
  missingVariants,
  moveImage,
  safeAdminPath,
  subtreeIds,
} from './admin-catalog';

const category = (id: number, parentId: number | null) =>
  ({ id, parentId, name: `C${id}` }) as Category;
const color = (id: number, name: string) => ({ id, name }) as Color;
const size = (id: number, name: string) => ({ id, name }) as Size;
const image = (id: number, sortOrder: number) => ({ id, sortOrder }) as ProductImage;

describe('category tree', () => {
  const categories = [category(1, null), category(2, null), category(3, 1), category(4, 3)];

  it('puts children under their parent with a depth', () => {
    expect(flattenCategories(categories).map(({ id, depth }) => [id, depth])).toEqual([
      [1, 0],
      [3, 1],
      [4, 2],
      [2, 0],
    ]);
  });

  it('finds a category and everything below it, which cannot become its parent', () => {
    expect([...subtreeIds(categories, 1)].sort()).toEqual([1, 3, 4]);
  });
});

describe('missingVariants', () => {
  const product = { id: 7, slug: 'air-runner-kids' };

  it('combines colors and sizes, skipping what exists, with unique SKUs', () => {
    const rows = missingVariants(
      product,
      [color(1, 'Black'), color(2, 'Off White')],
      [size(1, 'EU 30'), size(2, '2-3Y')],
      [{ colorId: 1, sizeId: 1 }],
    );
    expect(rows.map(({ sku }) => sku)).toEqual([
      'ARK7-BLACK-23Y',
      'ARK7-OFFWHITE-EU30',
      'ARK7-OFFWHITE-23Y',
    ]);
  });

  it('uses the ID for names without Latin letters', () => {
    const [row] = missingVariants(product, [color(5, 'কালো')], [size(6, 'বড়')], []);
    expect(row!.sku).toBe('ARK7-C5-S6');
  });
});

describe('moveImage', () => {
  const images = [image(10, 0), image(11, 1), image(12, 2)];

  it('gives only the images whose position changed', () => {
    expect(moveImage(images, 0, 1)).toEqual([
      { id: 11, sortOrder: 0 },
      { id: 10, sortOrder: 1 },
    ]);
    expect(moveImage(images, 2, 0)).toHaveLength(3);
    expect(moveImage(images, 1, 1)).toEqual([]);
  });

  it('ignores moves past either end and fills gaps left by deleted images', () => {
    expect(moveImage(images, 0, -1)).toEqual([]);
    expect(moveImage([image(1, 0), image(2, 5)], 0, 1)).toEqual([
      { id: 2, sortOrder: 0 },
      { id: 1, sortOrder: 1 },
    ]);
  });
});

describe('cleanSizeGuide', () => {
  it('trims and drops empty rows and an empty note', () => {
    expect(
      cleanSizeGuide({
        columns: [' Size ', 'Chest'],
        rows: [
          [' M', '38 '],
          ['', ' '],
        ],
        note: ' ',
      }),
    ).toEqual({ columns: ['Size', 'Chest'], rows: [['M', '38']], note: undefined });
    expect(cleanSizeGuide(null)).toBeNull();
  });
});

it('checks the type and size of an image before uploading', () => {
  const file = (name: string, type: string, size = 10) =>
    Object.defineProperty(new File([], name, { type }), 'size', { value: size });
  expect(checkImageFile(file('a.webp', 'image/webp', 5 * 1024 * 1024))).toBeNull();
  expect(checkImageFile(file('a.jpg', 'image/jpeg', 5 * 1024 * 1024 + 1))).toMatch('5 MB');
  expect(checkImageFile(file('a.gif', 'image/gif'))).toMatch('JPG');
});

it.each([
  ['/admin/products?page=2', '/admin/products?page=2'],
  ['/admin', '/admin'],
  [undefined, '/admin'],
  ['https://evil.test/admin/', '/admin'],
  ['//evil.test/admin/', '/admin'],
  ['/administrator', '/admin'],
  ['/admin/login', '/admin'],
  ['/admin/../checkout', '/admin'],
])('returns from login to %s as %s', (next, expected) => {
  expect(safeAdminPath(next)).toBe(expected);
});

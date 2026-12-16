import type { NestExpressApplication } from '@nestjs/platform-express';
import { Category, InventoryMovement, Product, ProductVariant } from '../src/database/models';
import {
  createClient,
  createProduct,
  createTaxonomy,
  createVariant,
  type Client,
  type Taxonomy,
} from './catalog-fixtures';
import { createTestApp, getSequelize, truncateTables } from './test-utils';

type Row = Record<string, unknown> & { id: number };

const failure = (status: number, code: string) => ({
  status,
  body: { success: false, error: { code } },
});

const invalid = (...fields: string[]) => ({
  status: 400,
  body: { error: { code: 'VALIDATION_ERROR', details: fields.map((field) => ({ field })) } },
});

describe('Admin catalog', () => {
  let app: NestExpressApplication;
  let admin: Client;
  let taxonomy: Taxonomy;

  beforeAll(async () => {
    app = await createTestApp();
  });

  beforeEach(async () => {
    await truncateTables(getSequelize(app));
    admin = await createClient(app);
    taxonomy = await createTaxonomy();
  });

  afterAll(() => app?.close());

  it.each([
    'categories',
    'attributes/age-groups',
    'attributes/sizes',
    'attributes/colors',
    'attributes/brands',
    'products',
    'inventory',
    'inventory/movements',
    'settings',
  ])('blocks customers from /admin/%s', async (path) => {
    const customer = await createClient(app, 'CUSTOMER');
    expect(await customer.send('get', `/admin/${path}`)).toMatchObject(failure(403, 'FORBIDDEN'));
  });

  describe('categories', () => {
    it('creates, updates and deletes a subcategory', async () => {
      const { footwear, clothing } = taxonomy;
      const created = await admin.send<Row>('post', '/admin/categories', {
        name: '  Kids’ Sandals & Clogs ',
        parentId: footwear.id,
      });
      expect(created).toMatchObject({
        status: 201,
        body: {
          data: { name: 'Kids’ Sandals & Clogs', slug: 'kids-sandals-clogs', isActive: true },
        },
      });
      const path = `/admin/categories/${created.body.data.id}`;

      const updated = await admin.send('patch', path, { parentId: clothing.id, isActive: false });
      expect(updated).toMatchObject({
        status: 200,
        body: { data: { slug: 'kids-sandals-clogs', parentId: clothing.id, isActive: false } },
      });
      const moved = await admin.send('patch', path, { parentId: null });
      expect(moved.body.data).toMatchObject({ parentId: null });

      const notFound = failure(404, 'CATEGORY_NOT_FOUND');
      expect((await admin.send('delete', path)).status).toBe(200);
      expect(await admin.send('get', path)).toMatchObject(notFound);
      expect(await admin.send('delete', path)).toMatchObject(notFound);
    });

    it('rejects bad input', async () => {
      const post = (body: object) => admin.send('post', '/admin/categories', body);
      expect(await post({ name: ' ' })).toMatchObject(invalid('name'));
      expect(await post({ name: 'Bags', slug: 'Bad Slug' })).toMatchObject(invalid('slug'));
      expect(await post({ name: 'জুতা' })).toMatchObject(invalid('slug'));
      expect(await post({ name: 'Footwear' })).toMatchObject(failure(409, 'SLUG_TAKEN'));
      expect(await post({ name: 'Bags', parentId: 999 })).toMatchObject(
        failure(400, 'INVALID_REFERENCE'),
      );
      const path = `/admin/categories/${taxonomy.footwear.id}`;
      expect(await admin.send('patch', path, { name: null })).toMatchObject(invalid('name'));
      expect(await admin.send('patch', path, { sortOrder: null })).toMatchObject(
        invalid('sortOrder'),
      );
    });

    it('never puts a category inside itself', async () => {
      const { footwear, sneakers } = taxonomy;
      for (const parentId of [footwear.id, sneakers.id]) {
        expect(
          await admin.send('patch', `/admin/categories/${footwear.id}`, { parentId }),
        ).toMatchObject(failure(400, 'CATEGORY_CYCLE'));
      }
    });

    it('keeps a category that has products or subcategories', async () => {
      const { footwear, sneakers } = taxonomy;
      const product = await createProduct(taxonomy);
      await product.destroy(); // deleted products still point at it
      for (const { id } of [footwear, sneakers]) {
        expect(await admin.send('delete', `/admin/categories/${id}`)).toMatchObject(
          failure(409, 'RECORD_IN_USE'),
        );
      }
      expect(await Category.count()).toBe(3);
    });
  });

  describe('attributes', () => {
    it.each([
      ['age-groups', { name: 'Newborn', ageRangeLabel: '0-3 Months' }, { slug: 'newborn' }],
      ['sizes', { name: 'XL', sizeGroup: 'ADULT_APPAREL' }, { sortOrder: 0 }],
      ['colors', { name: 'Olive', hexCode: '#808000' }, {}],
      ['brands', { name: 'Local Label' }, { slug: 'local-label' }],
    ])('manages %s', async (kind, input, defaults) => {
      const base = `/admin/attributes/${kind}`;
      const created = await admin.send<Row>('post', base, input);
      expect(created).toMatchObject({
        status: 201,
        body: { data: { ...input, ...defaults, isActive: true } },
      });
      expect(await admin.send('post', base, input)).toMatchObject({ status: 409 });

      const { id } = created.body.data;
      const path = `${base}/${id}`;
      expect(await admin.send('patch', path, { name: 'Renamed', isActive: false })).toMatchObject({
        status: 200,
        body: { data: { ...defaults, name: 'Renamed', isActive: false } },
      });
      const list = await admin.send<Row[]>('get', base);
      expect(list.body.data.find((row) => row.id === id)).toMatchObject({ name: 'Renamed' });
      expect((await admin.send('delete', path)).status).toBe(200);
      expect((await admin.send('patch', path, { name: 'Gone' })).status).toBe(404);
    });

    it('rejects an invalid color or size group', async () => {
      const color = { name: 'Red', hexCode: 'red' };
      expect(await admin.send('post', '/admin/attributes/colors', color)).toMatchObject(
        invalid('hexCode'),
      );
      const size = { name: 'XL', sizeGroup: 'HUGE' };
      expect(await admin.send('post', '/admin/attributes/sizes', size)).toMatchObject(
        invalid('sizeGroup'),
      );
    });

    it('keeps a size that variants use', async () => {
      const product = await createProduct(taxonomy);
      await createVariant(taxonomy, { productId: product.id, sku: 'AR-BLK-30' });
      expect(
        await admin.send('delete', `/admin/attributes/sizes/${taxonomy.eu30.id}`),
      ).toMatchObject(failure(409, 'RECORD_IN_USE'));
    });
  });

  describe('products', () => {
    const input = () => ({
      name: 'Organic Baby Romper',
      categoryId: taxonomy.clothing.id,
      ageGroupId: taxonomy.kids.id,
      gender: 'UNISEX',
      productType: 'CLOTHING',
      description: 'Soft cotton.',
      basePrice: 1250.5,
    });

    it('lets a product have no age group', async () => {
      const { ageGroupId, ...bag } = input();
      const created = await admin.send<{ id: number }>('post', '/admin/products', bag);
      expect(created).toMatchObject({ status: 201, body: { data: { ageGroup: null } } });
      const path = `/admin/products/${created.body.data.id}`;
      expect((await admin.send('patch', path, { ageGroupId })).body.data).toMatchObject({
        ageGroup: { name: 'Kids' },
      });
      expect((await admin.send('patch', path, { ageGroupId: null })).body.data).toMatchObject({
        ageGroup: null,
      });
      expect((await admin.send('get', '/admin/products')).body.data).toMatchObject([
        { ageGroup: null },
      ]);
    });

    it('creates a draft without a brand (TC-PRD-01)', async () => {
      const sizeGuide = { columns: ['Age', 'Chest'], rows: [['0-3M', '40 cm']] };
      const res = await admin.send('post', '/admin/products', {
        ...input(),
        brandId: null,
        sizeGuide,
        attributes: [{ key: 'Material', value: 'Cotton' }],
      });
      expect(res).toMatchObject({
        status: 201,
        body: {
          data: {
            slug: 'organic-baby-romper',
            status: 'DRAFT',
            brandId: null,
            brand: null,
            basePrice: 1250.5,
            sizeGuide,
            category: { name: 'Clothing' },
            attributes: [{ key: 'Material', value: 'Cotton' }],
            variants: [],
            images: [],
          },
        },
      });
    });

    it('rejects bad input', async () => {
      const post = (body: object) => admin.send('post', '/admin/products', { ...input(), ...body });
      expect(await post({ basePrice: -1 })).toMatchObject(invalid('basePrice'));
      expect(await post({ basePrice: 10.999 })).toMatchObject(invalid('basePrice'));
      expect(await post({ basePrice: '100' })).toMatchObject(invalid('basePrice'));
      expect(await post({ gender: 'OTHER', sizeGuide: [] })).toMatchObject(
        invalid('gender', 'sizeGuide'),
      );
      const guide = (sizeGuide: object) => post({ sizeGuide });
      expect(await guide({ columns: [], rows: [['M']] })).toMatchObject(
        invalid('sizeGuide.columns', 'sizeGuide.rows'),
      );
      for (const rows of [[['M']], [['M', 38]], ['M'], []]) {
        expect(await guide({ columns: ['Size', 'Chest'], rows })).toMatchObject(
          invalid('sizeGuide.rows'),
        );
      }
      expect(await post({ attributes: [{ key: 'Fit', value: '' }] })).toMatchObject(
        invalid('attributes.0.value'),
      );
      expect(await post({ averageRating: 5 })).toMatchObject(invalid('averageRating'));
      const reference = await post({ categoryId: 999 });
      expect(reference).toMatchObject(failure(400, 'INVALID_REFERENCE'));
      expect(reference.body.error?.details).toMatchObject([{ field: 'categoryId' }]);
      expect(await Product.count()).toBe(0);
    });

    it('updates only what is sent and replaces attributes as a set', async () => {
      const { body } = await admin.send<Row>('post', '/admin/products', {
        ...input(),
        shortDescription: 'Soft',
        attributes: [{ key: 'Material', value: 'Cotton' }],
      });
      const path = `/admin/products/${body.data.id}`;
      expect((await admin.send('patch', path, { basePrice: 990 })).body.data).toMatchObject({
        name: 'Organic Baby Romper',
        basePrice: 990,
        shortDescription: 'Soft',
        attributes: [{ key: 'Material' }],
      });
      const attributes = [
        { key: 'Fit', value: 'Relaxed' },
        { key: 'Season', value: 'Summer' },
      ];
      const res = await admin.send('patch', path, { attributes, shortDescription: null });
      expect(res.body.data).toMatchObject({ attributes, shortDescription: null });
    });

    it('publishes only a product with an active variant', async () => {
      const product = await createProduct(taxonomy, { status: 'DRAFT' });
      const publish = () =>
        admin.send('patch', `/admin/products/${product.id}`, { status: 'ACTIVE' });
      expect(await publish()).toMatchObject(failure(400, 'NO_ACTIVE_VARIANT'));

      const variant = await createVariant(taxonomy, {
        productId: product.id,
        sku: 'AR-BLK-30',
        isActive: false,
      });
      expect(await publish()).toMatchObject(failure(400, 'NO_ACTIVE_VARIANT'));
      await variant.update({ isActive: true });
      expect((await publish()).body.data).toMatchObject({ status: 'ACTIVE' });
    });

    it('lists, searches and soft-deletes', async () => {
      const sneaker = await createProduct(taxonomy);
      const productId = sneaker.id;
      await createVariant(taxonomy, { productId, sku: 'AR-1', stockQuantity: 4 });
      const colorId = taxonomy.navy.id;
      await createVariant(taxonomy, { productId, sku: 'AR-2', colorId, stockQuantity: 3 });
      await createProduct(taxonomy, { name: '100% Cotton', slug: 'cotton', status: 'DRAFT' });

      const list = async (query: string) => {
        const { body } = await admin.send<Row[]>('get', `/admin/products?${query}`);
        return body.data.map(({ slug }) => slug);
      };
      const first = await admin.send<Row[]>('get', '/admin/products?limit=1');
      expect(first.body).toMatchObject({
        data: [{ slug: 'cotton', variantCount: 0, totalStock: 0 }],
        meta: { page: 1, limit: 1, total: 2, totalPages: 2 },
      });
      const second = await admin.send<Row[]>('get', '/admin/products?limit=1&page=2');
      expect(second.body.data).toMatchObject([
        {
          slug: sneaker.slug,
          variantCount: 2,
          totalStock: 7,
          category: { name: 'Sneakers' },
          ageGroup: { name: 'Kids' },
        },
      ]);
      expect(await list('q=runner')).toEqual([sneaker.slug]);
      expect(await list('q=ar-2')).toEqual([sneaker.slug]);
      expect(await list('q=%25')).toEqual(['cotton']); // a literal percent sign
      expect(await list('status=DRAFT')).toEqual(['cotton']);

      expect((await admin.send('delete', `/admin/products/${productId}`)).status).toBe(200);
      expect(await list('')).toEqual(['cotton']);
      expect(await Product.count({ paranoid: false })).toBe(2);
      expect(await admin.send('get', `/admin/products/${productId}`)).toMatchObject(
        failure(404, 'PRODUCT_NOT_FOUND'),
      );
    });
  });

  describe('variants', () => {
    let path: string;
    const input = () => ({
      sizeId: taxonomy.eu30.id,
      colorId: taxonomy.black.id,
      sku: 'AR-BLK-30',
      price: 3850,
      salePrice: 3450,
      stockQuantity: 7,
    });

    beforeEach(async () => {
      const product = await createProduct(taxonomy);
      path = `/admin/products/${product.id}/variants`;
    });

    it('records the opening stock in the ledger', async () => {
      const res = await admin.send<Row>('post', path, input());
      expect(res).toMatchObject({
        status: 201,
        body: {
          data: {
            sku: 'AR-BLK-30',
            price: 3850,
            salePrice: 3450,
            stockQuantity: 7,
            lowStockThreshold: 5,
            size: { name: 'EU 30' },
            color: { name: 'Black' },
          },
        },
      });
      expect((await InventoryMovement.findAll()).map((row) => row.toJSON())).toMatchObject([
        {
          variantId: res.body.data.id,
          movementType: 'MANUAL_RESTOCK',
          previousStock: 0,
          changeAmount: 7,
          newStock: 7,
          adminId: admin.userId,
        },
      ]);
    });

    it('rejects a duplicate combination (TC-PRD-03) or SKU', async () => {
      await admin.send('post', path, input());
      expect(await admin.send('post', path, { ...input(), sku: 'OTHER' })).toMatchObject(
        failure(409, 'DUPLICATE_VARIANT'),
      );
      const sameSku = { ...input(), colorId: taxonomy.navy.id };
      expect(await admin.send('post', path, sameSku)).toMatchObject(failure(409, 'DUPLICATE_SKU'));
      expect(await ProductVariant.count()).toBe(1);
      expect(await InventoryMovement.count()).toBe(1);
    });

    it('updates prices but never stock', async () => {
      const { body } = await admin.send<Row>('post', path, input());
      const patch = (changes: object) => admin.send('patch', `${path}/${body.data.id}`, changes);
      expect((await patch({ price: 4000 })).body.data).toMatchObject({
        price: 4000,
        salePrice: 3450,
        stockQuantity: 7,
      });
      expect(await patch({ stockQuantity: 99 })).toMatchObject(invalid('stockQuantity'));
      // The sale price must stay below the price, whichever of them changes.
      expect(await patch({ price: 3000 })).toMatchObject(failure(400, 'INVALID_SALE_PRICE'));
      expect(await patch({ salePrice: 4000 })).toMatchObject(failure(400, 'INVALID_SALE_PRICE'));
      expect((await patch({ price: 3000, salePrice: null })).body.data).toMatchObject({
        price: 3000,
        salePrice: null,
      });
    });

    it('belongs to the product in the URL', async () => {
      const { body } = await admin.send<Row>('post', path, input());
      const other = await createProduct(taxonomy, { slug: 'other' });
      const wrong = `/admin/products/${other.id}/variants/${body.data.id}`;
      const notFound = failure(404, 'PRODUCT_VARIANT_NOT_FOUND');
      expect(await admin.send('patch', wrong, { price: 1 })).toMatchObject(notFound);
      expect(await admin.send('delete', wrong)).toMatchObject(notFound);
      expect(await admin.send('post', '/admin/products/999/variants', input())).toMatchObject(
        failure(404, 'PRODUCT_NOT_FOUND'),
      );
    });

    it('deletes a variant only while it has no stock history', async () => {
      const stocked = await admin.send<Row>('post', path, input());
      expect(await admin.send('delete', `${path}/${stocked.body.data.id}`)).toMatchObject(
        failure(409, 'RECORD_IN_USE'),
      );
      const unused = await admin.send<Row>('post', path, {
        ...input(),
        sku: 'AR-NVY-30',
        colorId: taxonomy.navy.id,
        stockQuantity: 0,
      });
      expect((await admin.send('delete', `${path}/${unused.body.data.id}`)).status).toBe(200);
      expect(await ProductVariant.count()).toBe(1);
    });
  });
});

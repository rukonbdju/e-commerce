import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { WishlistItem, type Product } from '../src/database/models';
import {
  createClient,
  createProduct,
  createTaxonomy,
  createVariant,
  type Client,
  type Taxonomy,
} from './catalog-fixtures';
import { createTestApp, getSequelize, truncateTables } from './test-utils';

describe('Wishlist', () => {
  let app: NestExpressApplication;
  let customer: Client;
  let taxonomy: Taxonomy;
  let sneaker: Product;
  let sandal: Product;

  beforeAll(async () => {
    app = await createTestApp();
  });

  beforeEach(async () => {
    await truncateTables(getSequelize(app));
    customer = await createClient(app, 'CUSTOMER');
    taxonomy = await createTaxonomy();
    sneaker = await createProduct(taxonomy, { name: 'Sneaker', slug: 'sneaker' });
    sandal = await createProduct(taxonomy, { name: 'Sandal', slug: 'sandal' });
    await createVariant(taxonomy, { productId: sneaker.id, sku: 'SN', salePrice: 3450 });
    await createVariant(taxonomy, { productId: sandal.id, sku: 'SA', stockQuantity: 2 });
  });

  afterAll(() => app?.close());

  const add = (productId: unknown, client = customer) =>
    client.send('post', '/wishlist', { productId });
  const slugs = async (client = customer) =>
    (await client.send<{ slug: string }[]>('get', '/wishlist')).body.data.map(({ slug }) => slug);

  it('is empty at first', async () => {
    expect(await customer.send('get', '/wishlist')).toMatchObject({
      status: 200,
      body: { data: [] },
    });
  });

  it('lists the saved products as cards, the last saved first', async () => {
    expect((await add(sneaker.id)).status).toBe(201);
    await add(sandal.id);
    const { body } = await customer.send('get', '/wishlist');
    expect(body.data).toMatchObject([
      { slug: 'sandal', price: 3850, salePrice: null, inStock: true },
      { slug: 'sneaker', price: 3850, salePrice: 3450, effectivePrice: 3450, inStock: false },
    ]);
  });

  it('saves a product once, even when asked twice at the same time', async () => {
    const answers = await Promise.all([add(sneaker.id), add(sneaker.id), add(sneaker.id)]);
    expect(answers.map(({ status }) => status)).toEqual([201, 201, 201]);
    expect(await WishlistItem.count()).toBe(1);
  });

  it('removes a product, and does not mind if it is already gone', async () => {
    await add(sneaker.id);
    await add(sandal.id);
    for (let i = 0; i < 2; i += 1) {
      expect((await customer.send('delete', `/wishlist/${sneaker.id}`)).status).toBe(200);
    }
    expect(await slugs()).toEqual(['sandal']);
  });

  it('hides products that are no longer published', async () => {
    await add(sneaker.id);
    await add(sandal.id);
    await sneaker.update({ status: 'ARCHIVED' });
    expect(await slugs()).toEqual(['sandal']);
  });

  it('takes only published products', async () => {
    await sneaker.update({ status: 'DRAFT' });
    for (const id of [sneaker.id, 9999]) {
      expect(await add(id)).toMatchObject({
        status: 404,
        body: { error: { code: 'PRODUCT_NOT_FOUND' } },
      });
    }
    expect((await add('x')).status).toBe(400);
  });

  it("is each customer's own", async () => {
    const other = await createClient(app, 'CUSTOMER');
    await add(sneaker.id);
    await other.send('delete', `/wishlist/${sneaker.id}`);
    expect(await slugs(other)).toEqual([]);
    expect(await slugs()).toEqual(['sneaker']);
  });

  it('is only for customers', async () => {
    const admin = await createClient(app);
    expect((await admin.send('get', '/wishlist')).status).toBe(403);
    await request(app.getHttpServer()).get('/api/v1/wishlist').expect(401);
  });
});

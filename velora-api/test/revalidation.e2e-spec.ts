import type { NestExpressApplication } from '@nestjs/platform-express';
import { AgeGroup, Category, StoreSetting, type ProductVariant } from '../src/database/models';
import {
  createClient,
  createProduct,
  createTaxonomy,
  createVariant,
  type Client,
  type Taxonomy,
} from './catalog-fixtures';
import { createTestApp, getSequelize, truncateTables } from './test-utils';

const PRODUCT_TAGS = ['home', 'products', 'product:kids-sneaker', 'category:sneakers'];

describe('Storefront revalidation and sitemap data', () => {
  const sendTags = jest.fn<Promise<void>, [string[]]>();
  let app: NestExpressApplication;
  let admin: Client;
  let taxonomy: Taxonomy;
  let productId: number;
  let variant: ProductVariant;

  beforeAll(async () => {
    app = await createTestApp({ sendTags });
  });

  beforeEach(async () => {
    await truncateTables(getSequelize(app));
    admin = await createClient(app);
    taxonomy = await createTaxonomy();
    ({ id: productId } = await createProduct(taxonomy, { slug: 'kids-sneaker' }));
    variant = await createVariant(taxonomy, { productId, sku: 'AR-1', stockQuantity: 2 });
    sendTags.mockReset().mockResolvedValue();
  });

  afterAll(() => app?.close());

  it('clears the product when it is updated (TC-PRD-02)', async () => {
    const changes = { name: 'New name', basePrice: 4000 };
    expect(await admin.send('patch', `/admin/products/${productId}`, changes)).toMatchObject({
      status: 200,
      body: { data: changes },
    });
    expect(sendTags.mock.calls).toEqual([[PRODUCT_TAGS]]);
  });

  it('clears a product when it is created, deleted, or its variants change', async () => {
    const created = await admin.send('post', '/admin/products', {
      name: 'Plain Tee',
      categoryId: taxonomy.clothing.id,
      ageGroupId: taxonomy.kids.id,
      gender: 'UNISEX',
      productType: 'CLOTHING',
      description: 'A tee.',
      basePrice: 500,
    });
    expect(created.status).toBe(201);
    expect(sendTags).toHaveBeenLastCalledWith([
      'home',
      'products',
      'product:plain-tee',
      'category:clothing',
    ]);
    const path = `/admin/products/${productId}`;
    await admin.send('patch', `${path}/variants/${variant.id}`, { price: 4100 });
    await admin.send('delete', path);
    expect(sendTags.mock.calls.slice(1)).toEqual([[PRODUCT_TAGS], [PRODUCT_TAGS]]);
  });

  it('clears the taxonomy and everything listed by it', async () => {
    const { sneakers, kids, black } = taxonomy;
    const paths = [
      `categories/${sneakers.id}`,
      `attributes/age-groups/${kids.id}`,
      `attributes/colors/${black.id}`,
    ];
    for (const path of paths) {
      expect((await admin.send('patch', `/admin/${path}`, { name: 'Renamed' })).status).toBe(200);
    }
    expect(sendTags.mock.calls).toEqual(paths.map(() => [['categories', 'products']]));
  });

  it('clears the settings', async () => {
    await StoreSetting.create({ supportEmail: 'a@example.com', supportPhone: '01700000000' });
    expect((await admin.send('patch', '/admin/settings', { storeName: 'New' })).status).toBe(200);
    expect(sendTags.mock.calls).toEqual([[['settings', 'home']]]);
  });

  it('clears a product when a variant sells out or is back in stock', async () => {
    const adjust = (changeAmount: number) =>
      admin.send('post', '/admin/inventory/adjust', {
        variantId: variant.id,
        changeAmount,
        reason: 'MANUAL_CORRECTION',
      });
    expect((await adjust(-1)).status).toBe(200);
    expect((await adjust(-5)).status).toBe(400);
    expect(sendTags).not.toHaveBeenCalled();
    await adjust(-1);
    await adjust(3);
    expect(sendTags.mock.calls).toEqual([[['product:kids-sneaker']], [['product:kids-sneaker']]]);
  });

  it('sends nothing for reads and failed changes', async () => {
    await admin.send('get', '/admin/products');
    await admin.send('get', `/admin/products/${productId}`);
    expect((await admin.send('patch', '/admin/products/999', { name: 'X' })).status).toBe(404);
    expect((await admin.send('delete', `/admin/categories/${taxonomy.footwear.id}`)).status).toBe(
      409,
    );
    expect(sendTags).not.toHaveBeenCalled();
  });

  it('saves the change even when the storefront cannot be reached', async () => {
    sendTags.mockRejectedValue(new Error('ECONNREFUSED'));
    const res = await admin.send('patch', `/admin/products/${productId}`, { name: 'Saved' });
    expect(res).toMatchObject({ status: 200, body: { data: { name: 'Saved' } } });
  });

  it('lists only public pages for the sitemap', async () => {
    const { footwear, adults, clothing } = taxonomy;
    await createProduct(taxonomy, { slug: 'draft', status: 'DRAFT' });
    await (await createProduct(taxonomy, { slug: 'deleted' })).destroy();
    await clothing.update({ isActive: false });
    await Category.create({ name: 'Shirts', slug: 'shirts', parentId: clothing.id });
    await AgeGroup.update({ isActive: false }, { where: { id: adults.id } });

    const customer = await createClient(app, 'CUSTOMER');
    const { status, body } = await customer.send('get', '/seo/sitemap-data');
    expect(status).toBe(200);
    const page = (slug: string) => ({ slug, updatedAt: expect.any(String) as string });
    expect(body.data).toEqual({
      categories: [page(footwear.slug), page('sneakers')],
      ageGroups: [page('kids')],
      products: [page('kids-sneaker')],
    });
  });
});

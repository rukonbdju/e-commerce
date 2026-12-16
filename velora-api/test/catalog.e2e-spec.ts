import type { NestExpressApplication } from '@nestjs/platform-express';
import { Brand, Product, ProductAttribute, ProductImage } from '../src/database/models';
import {
  createClient,
  createProduct,
  createTaxonomy,
  createVariant,
  type Client,
  type Taxonomy,
} from './catalog-fixtures';
import { createTestApp, getSequelize, truncateTables } from './test-utils';

type Card = Record<string, unknown> & { slug: string };

describe('Public catalog', () => {
  let app: NestExpressApplication;
  let client: Client;
  let taxonomy: Taxonomy;

  beforeAll(async () => {
    app = await createTestApp();
  });

  beforeEach(async () => {
    await truncateTables(getSequelize(app));
    client = await createClient(app, 'CUSTOMER');
    taxonomy = await createTaxonomy();
  });

  afterAll(() => app?.close());

  /**
   * Sneaker: EU 30 Black at 3850, on sale for 3450 (stock 7); EU 31 Navy at 4200 (stock 0).
   * Shirt: EU 30 Black at 950 (stock 1).
   */
  const createCatalog = async () => {
    const sneaker = await createProduct(taxonomy);
    await createVariant(taxonomy, {
      productId: sneaker.id,
      sku: 'AR-BLK-30',
      salePrice: 3450,
      stockQuantity: 7,
    });
    await createVariant(taxonomy, {
      productId: sneaker.id,
      sku: 'AR-NVY-31',
      sizeId: taxonomy.eu31.id,
      colorId: taxonomy.navy.id,
      price: 4200,
    });
    const brand = await Brand.create({ name: 'Local Label', slug: 'local-label' });
    const shirt = await createProduct(taxonomy, {
      name: 'Relaxed Linen Shirt',
      slug: 'linen-shirt',
      shortDescription: 'Breathable summer shirts for men',
      categoryId: taxonomy.clothing.id,
      ageGroupId: taxonomy.adults.id,
      gender: 'MEN',
      productType: 'CLOTHING',
      isFeatured: true,
      brandId: brand.id,
    });
    await createVariant(taxonomy, {
      productId: shirt.id,
      sku: 'LS-1',
      price: 950,
      stockQuantity: 1,
    });

    // None of these may ever show up.
    const draft = await createProduct(taxonomy, { slug: 'draft', status: 'DRAFT' });
    await createVariant(taxonomy, { productId: draft.id, sku: 'DRAFT' });
    await createProduct(taxonomy, { slug: 'no-variants' });
    const inactive = await createProduct(taxonomy, { slug: 'inactive-variant' });
    await createVariant(taxonomy, { productId: inactive.id, sku: 'INACTIVE', isActive: false });
    const deleted = await createProduct(taxonomy, { slug: 'deleted' });
    await createVariant(taxonomy, { productId: deleted.id, sku: 'DELETED' });
    await deleted.destroy();
    return { sneaker, shirt };
  };

  it('returns the active category tree and age groups', async () => {
    await taxonomy.clothing.update({ isActive: false });
    await taxonomy.adults.update({ isActive: false });
    const { body } = await client.send('get', '/categories');
    expect(body.data).toMatchObject({
      categories: [{ slug: 'footwear', children: [{ slug: 'sneakers', children: [] }] }],
      ageGroups: [{ slug: 'kids', ageRangeLabel: '2-12 Years' }],
    });
  });

  describe('listing', () => {
    const SNEAKER = 'air-runner-kids-sneaker';
    const SHIRT = 'linen-shirt';

    const slugs = async (query: string) => {
      const { status, body } = await client.send<Card[]>('get', `/products?${query}`);
      expect(status).toBe(200);
      return body.data.map(({ slug }) => slug);
    };

    beforeEach(createCatalog);

    it('returns cards for published products only, newest first', async () => {
      const { body } = await client.send<Card[]>('get', '/products');
      expect(body.meta).toEqual({ page: 1, limit: 24, total: 2, totalPages: 1 });
      expect(body.data.map(({ slug }) => slug)).toEqual([SHIRT, SNEAKER]);
      expect(body.data[1]).toEqual({
        id: expect.any(Number) as number,
        name: 'Air Runner Kids Sneaker',
        slug: SNEAKER,
        category: { id: taxonomy.sneakers.id, name: 'Sneakers', slug: 'sneakers' },
        image: null,
        hoverImage: null,
        price: 3850,
        salePrice: 3450,
        effectivePrice: 3450,
        colors: [
          { id: taxonomy.black.id, name: 'Black', hexCode: '#1A1A1A' },
          { id: taxonomy.navy.id, name: 'Navy', hexCode: '#1F2A44' },
        ],
        inStock: true,
        averageRating: 0,
        reviewCount: 0,
      });
    });

    it.each([
      ['category=footwear', [SNEAKER]], // includes subcategories
      ['category=sneakers', [SNEAKER]],
      ['category=unknown', []],
      ['ageGroup=adults', [SHIRT]],
      ['ageGroup=kids,adults', [SHIRT, SNEAKER]],
      ['gender=MEN', [SHIRT]],
      ['brand=local-label', [SHIRT]],
      ['size=EU-31', [SNEAKER]],
      ['color=navy', [SNEAKER]],
      ['q=sneaker', [SNEAKER]],
      ['q=kids+sneakers', [SNEAKER]],
      ['q=kids+shirt', []],
      ['q=the+summer+shirt', [SHIRT]],
      ['q=lin', [SHIRT]],
      ['q=%2B%22*-(%40', []],
      ['sort=price_asc', [SHIRT, SNEAKER]],
      ['sort=price_desc', [SNEAKER, SHIRT]],
      ['onSale=true', [SNEAKER]],
      ['onSale=true&size=EU-31', []],
      ['featured=true', [SHIRT]],
      ['limit=1&page=2', [SNEAKER]],
      ['page=9', []],
    ])('filters by %s', async (query, expected) => {
      expect(await slugs(query)).toEqual(expected);
    });

    it('gives cards a second image for the hover effect', async () => {
      const { id: productId } = (await Product.findOne({ where: { slug: SNEAKER } }))!;
      for (const [sortOrder, name] of ['main', 'hover', 'third'].entries()) {
        const url = `https://ik.example/${name}.jpg`;
        await ProductImage.create({ productId, imagekitFileId: name, url, sortOrder });
      }
      const { body } = await client.send('get', '/products?q=sneaker');
      expect(body.data).toMatchObject([
        {
          image: { url: 'https://ik.example/main.jpg' },
          hoverImage: { url: 'https://ik.example/hover.jpg' },
        },
      ]);
    });

    it('needs one variant that matches every filter', async () => {
      expect(await slugs('size=EU-30&color=black&minPrice=3000&maxPrice=3500')).toEqual([SNEAKER]);
      expect(await slugs('minPrice=3500&maxPrice=4000')).toEqual([]); // 3850 is on sale for 3450
      expect(await slugs('size=EU-31&color=black')).toEqual([]);
      expect(await slugs('size=EU-31&inStock=true')).toEqual([]);
      expect(await slugs('size=EU-31&inStock=false')).toEqual([SNEAKER]);
    });

    it.each(['limit=25', 'page=0', 'sort=random', 'minPrice=abc', 'gender=X', 'inStock=maybe'])(
      'rejects %s',
      async (query) => {
        expect((await client.send('get', `/products?${query}`)).status).toBe(400);
      },
    );

    it('counts the available filters', async () => {
      const filters = async (query: string) =>
        (await client.send('get', `/products/filters?${query}`)).body.data;
      expect(await filters('')).toMatchObject({
        categories: [
          { slug: 'clothing', count: 1 },
          { slug: 'sneakers', count: 1 },
        ],
        sizes: [
          { name: 'EU 30', sizeGroup: 'FOOTWEAR', count: 2 },
          { name: 'EU 31', sizeGroup: 'FOOTWEAR', count: 1 },
        ],
        colors: [
          { name: 'Black', hexCode: '#1A1A1A', count: 2 },
          { name: 'Navy', hexCode: '#1F2A44', count: 1 },
        ],
        brands: [{ slug: 'local-label', count: 1 }],
        price: { min: 950, max: 4200 },
      });
      expect(await filters('category=footwear&q=runner')).toMatchObject({
        brands: [],
        price: { min: 3450, max: 4200 },
      });
      expect(await filters('category=unknown')).toMatchObject({
        sizes: [],
        price: { min: null, max: null },
      });
    });
  });

  describe('related products', () => {
    const related = (slug: string) => client.send<Card[]>('get', `/products/${slug}/related`);
    const create = async (slug: string, values: Parameters<typeof createProduct>[1] = {}) => {
      const { id } = await createProduct(taxonomy, { slug, ...values });
      await createVariant(taxonomy, { productId: id, sku: slug });
    };

    it('puts the same category and age group first, then category, then age group', async () => {
      const { clothing, adults } = taxonomy;
      await create('this-one');
      await create('same-age', { categoryId: clothing.id });
      await create('same-category', { ageGroupId: adults.id });
      await create('same-both');
      await create('unrelated', { categoryId: clothing.id, ageGroupId: adults.id });
      await create('draft', { status: 'DRAFT' });
      await createProduct(taxonomy, { slug: 'no-variants' });
      const { status, body } = await related('this-one');
      expect(status).toBe(200);
      expect(body.data.map(({ slug }) => slug)).toEqual(['same-both', 'same-category', 'same-age']);
      expect(body.data[0]).toMatchObject({ price: 3850, inStock: false, colors: [{}] });
    });

    it('goes by category alone for a product without an age group', async () => {
      const { clothing } = taxonomy;
      await create('bag', { ageGroupId: null });
      await create('other-bag', { ageGroupId: null });
      await create('kids-bag');
      await create('unrelated', { categoryId: clothing.id, ageGroupId: null });
      const slugs = async (slug: string) => (await related(slug)).body.data.map((c) => c.slug);
      expect(await slugs('bag')).toEqual(['kids-bag', 'other-bag']);
      expect(await slugs('kids-bag')).toEqual(['other-bag', 'bag']);
      const { status, body } = await client.send('get', '/products/bag');
      expect(status).toBe(200);
      expect(body.data.ageGroup).toBeNull();
    });

    it('returns 8 at most, and 404 for a hidden product', async () => {
      for (let i = 0; i < 10; i += 1) await create(`product-${i}`);
      await create('draft', { status: 'DRAFT' });
      expect((await related('product-0')).body.data).toHaveLength(8);
      expect((await related('draft')).status).toBe(404);
    });
  });

  describe('detail', () => {
    it('returns everything the product page needs', async () => {
      const { sneaker } = await createCatalog();
      const image = { productId: sneaker.id, imagekitFileId: 'private-file-id' };
      await ProductImage.create({ ...image, url: 'https://ik.example/2.jpg', sortOrder: 0 });
      await ProductImage.create({
        ...image,
        url: 'https://ik.example/1.jpg',
        altText: 'Black',
        colorId: taxonomy.black.id,
        sortOrder: 1,
        isPrimary: true,
      });
      await ProductAttribute.create({ productId: sneaker.id, key: 'Season', value: 'All' });
      const sizeGuide = { columns: ['EU', 'Foot (cm)'], rows: [['30', '18.5']] };
      await sneaker.update({ sizeGuide });
      await createVariant(taxonomy, {
        productId: sneaker.id,
        sku: 'HIDDEN',
        colorId: taxonomy.navy.id,
        isActive: false,
      });

      const { status, body } = await client.send('get', `/products/${sneaker.slug}`);
      expect(status).toBe(200);
      expect(body.data).toMatchObject({
        id: sneaker.id,
        brand: null,
        category: { name: 'Sneakers', slug: 'sneakers' },
        ageGroup: { name: 'Kids', slug: 'kids', ageRangeLabel: '2-12 Years' },
        gender: 'UNISEX',
        productType: 'FOOTWEAR',
        sizeGuide,
        averageRating: 0,
        images: [
          { url: 'https://ik.example/1.jpg', altText: 'Black', isPrimary: true },
          { url: 'https://ik.example/2.jpg', colorId: null, isPrimary: false },
        ],
        attributes: [{ key: 'Season', value: 'All' }],
      });
      expect(JSON.stringify(body)).not.toContain('private-file-id');
      expect(body.data.variants).toEqual([
        {
          id: expect.any(Number) as number,
          sku: 'AR-BLK-30',
          size: { id: taxonomy.eu30.id, name: 'EU 30', sizeGroup: 'FOOTWEAR', sortOrder: 1 },
          color: { id: taxonomy.black.id, name: 'Black', hexCode: '#1A1A1A' },
          price: 3850,
          salePrice: 3450,
          effectivePrice: 3450,
          stockQuantity: 7,
          inStock: true,
        },
        expect.objectContaining({
          sku: 'AR-NVY-31',
          salePrice: null,
          effectivePrice: 4200,
          inStock: false,
        }) as object,
      ]);
    });

    it.each(['draft', 'deleted', 'missing'])('hides a %s product', async (slug) => {
      await createCatalog();
      expect(await client.send('get', `/products/${slug}`)).toMatchObject({
        status: 404,
        body: { error: { code: 'PRODUCT_NOT_FOUND' } },
      });
    });
  });
});

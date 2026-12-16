import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import {
  Cart,
  CartItem,
  InventoryMovement,
  ProductImage,
  StoreSetting,
  type Product,
  type ProductVariant,
} from '../src/database/models';
import {
  createClient,
  createProduct,
  createTaxonomy,
  createVariant,
  type Body,
  type Taxonomy,
} from './catalog-fixtures';
import { createTestApp, getSequelize, truncateTables } from './test-utils';

interface CartBody {
  cartToken: string | null;
  itemsCount: number;
  subtotal: number;
  freeDeliveryThreshold: number | null;
  qualifiesForFreeDelivery: boolean;
  amountToFreeDelivery: number;
  items: (Record<string, unknown> & { id: number; variantId: number; quantity: number })[];
}

const DAY_MS = 24 * 60 * 60 * 1000;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

describe('Cart', () => {
  let app: NestExpressApplication;
  let taxonomy: Taxonomy;
  let product: Product;
  let variant: ProductVariant;

  beforeAll(async () => {
    app = await createTestApp();
  });

  beforeEach(async () => {
    await truncateTables(getSequelize(app));
    await StoreSetting.create({ supportEmail: 'help@example.com', supportPhone: '01712345678' });
    taxonomy = await createTaxonomy();
    product = await createProduct(taxonomy);
    variant = await createVariant(taxonomy, {
      productId: product.id,
      sku: 'AR-BLK-30',
      price: 1000,
      stockQuantity: 5,
    });
  });

  afterAll(() => app?.close());

  let ip = 0;

  async function send(
    method: 'get' | 'post' | 'patch' | 'delete',
    path: string,
    { token, bearer, body }: { token?: string | null; bearer?: string; body?: object } = {},
  ) {
    ip += 1; // rate limits are on
    const agent = request(app.getHttpServer());
    const req = agent[method](`/api/v1/cart${path}`);
    void req.set('X-Forwarded-For', `10.2.${Math.floor(ip / 250)}.${(ip % 250) + 1}`);
    if (token) void req.set('X-Cart-Token', token);
    if (bearer) void req.set('Authorization', `Bearer ${bearer}`);
    const res = await req.send(body);
    return { status: res.status, body: res.body as Body<CartBody> };
  }

  const add = (quantity: unknown, token?: string | null, variantId = variant.id) =>
    send('post', '/items', { token, body: { variantId, quantity } });

  const failure = (status: number, code: string) => ({
    status,
    body: { success: false, error: { code } },
  });

  describe('guest', () => {
    it('adds a variant and gets a token (TC-CRT-01)', async () => {
      const { status, body } = await add(2);
      expect(status).toBe(201);
      expect(body.data).toMatchObject({
        cartToken: expect.stringMatching(UUID) as string,
        itemsCount: 2,
        subtotal: 2000,
        freeDeliveryThreshold: 3000,
        qualifiesForFreeDelivery: false,
        amountToFreeDelivery: 1000,
      });
      const { data } = (await send('get', '', { token: body.data.cartToken })).body;
      expect(data).toEqual(body.data);
      const cart = await Cart.findOne({ rejectOnEmpty: true });
      expect(cart.userId).toBeNull();
      const days = (cart.expiresAt!.getTime() - Date.now()) / DAY_MS;
      expect(days).toBeGreaterThan(29.9);
      expect(days).toBeLessThan(30.1);
      expect(await InventoryMovement.count()).toBe(0);
    });

    // MariaDB 11.6+ refused this: the item's stock changed after the cart had been read.
    it('can be added while an order changes its stock (TC-REG-001)', async () => {
      const token = (await add(1)).body.data.cartToken;
      const navy = await createVariant(taxonomy, {
        productId: product.id,
        sku: 'AR-NVY-30',
        colorId: taxonomy.navy.id,
        stockQuantity: 5,
      });
      const order = await getSequelize(app).transaction();
      await navy.update({ stockQuantity: 4 }, { transaction: order });
      const adding = add(1, token, navy.id);
      const started = adding.then(({ status }) => status);
      await new Promise((resolve) => setTimeout(resolve, 500)); // now it waits for the order
      await order.commit();
      expect(await started).toBe(201);
    });

    it('describes each item, with the photo of its color', async () => {
      const image = (url: string, colorId: number, isPrimary = false) =>
        ProductImage.create({
          productId: product.id,
          imagekitFileId: url,
          url,
          colorId,
          isPrimary,
        });
      await image('navy.jpg', taxonomy.navy.id, true);
      await image('black.jpg', taxonomy.black.id);
      await variant.update({ salePrice: 899.5 });
      const { data } = (await add(2)).body;
      expect(data.subtotal).toBe(1799);
      expect(data.items).toEqual([
        {
          id: expect.any(Number) as number,
          variantId: variant.id,
          sku: 'AR-BLK-30',
          product: { id: product.id, name: product.name, slug: product.slug },
          image: { url: 'black.jpg', altText: null },
          size: 'EU 30',
          color: 'Black',
          price: 1000,
          salePrice: 899.5,
          effectivePrice: 899.5,
          quantity: 2,
          lineTotal: 1799,
          available: 5,
          stockWarning: false,
        },
      ]);
    });

    it('adds to the quantity already there, up to the stock', async () => {
      const token = (await add(2)).body.data.cartToken;
      const second = await add(3, token);
      expect(second.body.data).toMatchObject({
        cartToken: token,
        itemsCount: 5,
        qualifiesForFreeDelivery: true,
        amountToFreeDelivery: 0,
      });
      expect(second.body.data.items).toHaveLength(1);
      const third = await add(1, token);
      expect(third).toMatchObject(failure(409, 'INSUFFICIENT_STOCK'));
      expect(third.body.error!.details).toEqual([
        { variantId: variant.id, requested: 6, available: 5 },
      ]);
    });

    it('changes a quantity, up to the stock (TC-CRT-02)', async () => {
      await variant.update({ stockQuantity: 3 });
      const { cartToken: token, items } = (await add(1)).body.data;
      const change = (quantity: unknown) =>
        send('patch', `/items/${items[0]!.id}`, { token, body: { quantity } });
      const changed = await change(3);
      expect(changed.status).toBe(200);
      expect(changed.body.data).toMatchObject({ itemsCount: 3, subtotal: 3000 });
      const refused = await change(4);
      expect(refused).toMatchObject(failure(409, 'INSUFFICIENT_STOCK'));
      expect(refused.body.error!.details).toMatchObject([{ available: 3 }]);
      expect(await change(0)).toMatchObject(failure(400, 'INVALID_QUANTITY'));
    });

    it('removes an item (TC-CRT-03)', async () => {
      const { cartToken: token, items } = (await add(1)).body.data;
      const path = `/items/${items[0]!.id}`;
      const removed = await send('delete', path, { token });
      expect(removed.status).toBe(200);
      expect(removed.body.data).toMatchObject({ itemsCount: 0, subtotal: 0, items: [] });
      expect(await send('delete', path, { token })).toMatchObject(
        failure(404, 'CART_ITEM_NOT_FOUND'),
      );
    });

    it('refuses a variant that cannot be bought (TC-CRT-04, TC-PRD-05)', async () => {
      const notFound = failure(404, 'VARIANT_NOT_FOUND');
      expect(await add(1, null, 999)).toMatchObject(notFound);
      await variant.update({ isActive: false });
      expect(await add(1)).toMatchObject(notFound);
      await variant.update({ isActive: true, stockQuantity: 0 });
      expect(await add(1)).toMatchObject(failure(409, 'INSUFFICIENT_STOCK'));
      await product.update({ status: 'DRAFT' });
      expect(await add(1)).toMatchObject(notFound);
      await product.update({ status: 'ACTIVE' });
      await product.destroy();
      expect(await add(1)).toMatchObject(notFound);
      expect(await Cart.count()).toBe(0);
    });

    it.each([0, -1, 1.5, '2', null, undefined])('refuses the quantity %p', async (quantity) => {
      expect(await add(quantity)).toMatchObject(failure(400, 'INVALID_QUANTITY'));
    });

    it('shows live prices and stock (TC-CRT-05)', async () => {
      const token = (await add(3)).body.data.cartToken;
      await variant.update({ price: 1200, stockQuantity: 2 });
      const { data } = (await send('get', '', { token })).body;
      expect(data.items).toMatchObject([
        { effectivePrice: 1200, quantity: 3, available: 2, stockWarning: true },
      ]);
    });

    it.each<[string, () => Promise<unknown>]>([
      ['sold out', () => variant.update({ stockQuantity: 0 })],
      ['deactivated', () => variant.update({ isActive: false })],
      ['unpublished', () => product.update({ status: 'ARCHIVED' })],
      ['deleted', () => product.destroy()],
    ])('keeps an item that was %s out of the subtotal', async (_case, change) => {
      const token = (await add(2)).body.data.cartToken;
      await change();
      const { data } = (await send('get', '', { token })).body;
      expect(data).toMatchObject({ itemsCount: 2, subtotal: 0 });
      expect(data.items).toMatchObject([
        { product: { name: product.name }, available: 0, stockWarning: true },
      ]);
    });

    it('has no free delivery when the store turned it off', async () => {
      await StoreSetting.update({ freeDeliveryThreshold: null }, { where: { id: 1 } });
      expect((await add(5)).body.data).toMatchObject({
        freeDeliveryThreshold: null,
        qualifiesForFreeDelivery: false,
        amountToFreeDelivery: 0,
      });
    });

    it('never accepts a token the server did not create', async () => {
      const token = '11111111-1111-4111-8111-111111111111';
      const empty = await send('get', '', { token });
      expect(empty.body.data).toMatchObject({ cartToken: null, itemsCount: 0, items: [] });
      expect((await add(1, token)).body.data.cartToken).not.toBe(token);
    });

    it('forgets an expired cart, and deletes it later', async () => {
      const token = (await add(1)).body.data.cartToken;
      await Cart.update({ expiresAt: new Date(Date.now() - 5000) }, { where: {} });
      expect((await send('get', '', { token })).body.data.itemsCount).toBe(0);
      const fresh = (await add(1, token)).body.data;
      expect(fresh.cartToken).not.toBe(token);
      expect(fresh.itemsCount).toBe(1);
      expect(await Cart.count()).toBe(1);
      expect(await CartItem.count()).toBe(1);
    });

    it("cannot touch another cart's items", async () => {
      const itemId = (await add(1)).body.data.items[0]!.id;
      const token = (await add(1)).body.data.cartToken;
      const notFound = failure(404, 'CART_ITEM_NOT_FOUND');
      const path = `/items/${itemId}`;
      expect(await send('patch', path, { token, body: { quantity: 2 } })).toMatchObject(notFound);
      expect(await send('delete', path, { token })).toMatchObject(notFound);
      expect(await send('delete', path)).toMatchObject(notFound);
    });

    it('counts every one of several adds at once', async () => {
      const token = (await add(1)).body.data.cartToken;
      const results = await Promise.all(Array.from({ length: 6 }, () => add(1, token)));
      expect(results.filter(({ status }) => status === 201)).toHaveLength(4);
      expect(results.filter(({ status }) => status === 409)).toHaveLength(2);
      expect((await send('get', '', { token })).body.data.itemsCount).toBe(5);
    });
  });

  describe('customer', () => {
    const merge = (bearer?: string, token?: string | null) =>
      send('post', '/merge', { bearer, token });

    const addAs = (bearer: string, quantity: number, token?: string | null) =>
      send('post', '/items', { bearer, token, body: { variantId: variant.id, quantity } });

    it('has one cart, without a token, on every device', async () => {
      const { token: bearer, userId } = await createClient(app, 'CUSTOMER');
      const results = await Promise.all([addAs(bearer, 1), addAs(bearer, 1), addAs(bearer, 1)]);
      expect(results.map(({ status }) => status)).toEqual([201, 201, 201]);
      const { data } = (await send('get', '', { bearer })).body;
      expect(data).toMatchObject({ cartToken: null, itemsCount: 3 });
      expect(await Cart.findAll()).toMatchObject([{ userId, cartToken: null, expiresAt: null }]);
    });

    it('merges the guest cart up to the stock (TC-CRT-06)', async () => {
      const { token: bearer } = await createClient(app, 'CUSTOMER');
      await addAs(bearer, 2);
      const token = (await add(2)).body.data.cartToken;
      await variant.update({ stockQuantity: 3 });
      const results = await Promise.all([merge(bearer, token), merge(bearer, token)]);
      for (const { status, body } of results) {
        expect(status).toBe(200);
        expect(body.data).toMatchObject({ cartToken: null });
      }
      expect((await merge(bearer, token)).body.data.itemsCount).toBe(3);
      expect(await Cart.count({ where: { userId: null } })).toBe(0);
      expect(await CartItem.count()).toBe(1);
    });

    it('merges into a new cart, without what cannot be bought', async () => {
      const { token: bearer } = await createClient(app, 'CUSTOMER');
      const navy = await createVariant(taxonomy, {
        productId: product.id,
        sku: 'AR-NVY-30',
        colorId: taxonomy.navy.id,
        stockQuantity: 5,
      });
      const token = (await add(2)).body.data.cartToken;
      await add(1, token, navy.id);
      await navy.update({ isActive: false });
      const { data } = (await merge(bearer, token)).body;
      expect(data.items).toMatchObject([{ variantId: variant.id, quantity: 2 }]);
    });

    it('needs a customer to merge', async () => {
      const { token: admin } = await createClient(app, 'ADMIN');
      expect(await merge()).toMatchObject(failure(401, 'UNAUTHORIZED'));
      expect(await merge(admin)).toMatchObject(failure(403, 'FORBIDDEN'));
    });

    it('treats an admin as a guest, and refuses a bad token', async () => {
      const { token: admin } = await createClient(app, 'ADMIN');
      expect((await addAs(admin, 1)).body.data.cartToken).toMatch(UUID);
      expect(await send('get', '', { bearer: 'expired' })).toMatchObject(
        failure(401, 'UNAUTHORIZED'),
      );
    });
  });
});

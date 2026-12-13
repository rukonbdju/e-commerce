import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { AuditLog, CartItem, Coupon, StoreSetting } from '../src/database/models';
import { CouponsService } from '../src/modules/coupons/coupons.service';
import {
  createClient,
  createProduct,
  createTaxonomy,
  createVariant,
  type Body,
  type Client,
} from './catalog-fixtures';
import { createTestApp, getSequelize, truncateTables } from './test-utils';

const DAY_MS = 24 * 60 * 60 * 1000;
const daysFromNow = (days: number) => new Date(Date.now() + days * DAY_MS);

const welcome = {
  code: 'WELCOME10',
  discountType: 'PERCENTAGE' as const,
  discountValue: 10,
  minOrderValue: 1500,
  startsAt: daysFromNow(-1),
  expiresAt: daysFromNow(30),
};

describe('Coupons', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });

  beforeEach(() => truncateTables(getSequelize(app)));

  afterAll(() => app?.close());

  const failure = (status: number, code: string, message?: string) => ({
    status,
    body: { success: false, error: { code, ...(message && { message }) } },
  });

  describe('validate', () => {
    let coupon: Coupon;
    let variantId: number;

    beforeEach(async () => {
      await StoreSetting.create({ supportEmail: 'help@example.com', supportPhone: '01712345678' });
      const taxonomy = await createTaxonomy();
      const product = await createProduct(taxonomy);
      const variant = await createVariant(taxonomy, {
        productId: product.id,
        sku: 'AR-BLK-30',
        price: 1000,
        stockQuantity: 5,
      });
      variantId = variant.id;
      coupon = await Coupon.create(welcome);
    });

    let ip = 0;
    async function guest(path: string, body: object, cartToken?: string) {
      ip += 1; // rate limits are on
      const req = request(app.getHttpServer())
        .post(`/api/v1${path}`)
        .set('X-Forwarded-For', `10.3.0.${ip}`);
      if (cartToken) void req.set('X-Cart-Token', cartToken);
      const res = await req.send(body);
      return { status: res.status, body: res.body as Body<Record<string, unknown>> };
    }

    async function guestCart(quantity: number): Promise<string> {
      const { body } = await guest('/cart/items', { variantId, quantity });
      return body.data.cartToken as string;
    }

    it('works out the discount from the cart of a guest', async () => {
      const token = await guestCart(2);
      expect(await guest('/coupons/validate', { code: ' welcome10 ' }, token)).toEqual({
        status: 200,
        body: {
          success: true,
          data: { code: 'WELCOME10', subtotal: 2000, discountAmount: 200, netSubtotal: 1800 },
        },
      });
      expect((await coupon.reload()).usedCount).toBe(0); // only an order uses it
    });

    it('works out the discount from the cart of a customer', async () => {
      const customer = await createClient(app, 'CUSTOMER');
      await customer.send('post', '/cart/items', { variantId, quantity: 3 });
      const result = await customer.send('post', '/coupons/validate', { code: 'WELCOME10' });
      expect(result).toMatchObject({ status: 200, body: { data: { discountAmount: 300 } } });
    });

    it('says why a coupon is refused', async () => {
      const token = await guestCart(1);
      const validate = (code = 'WELCOME10') => guest('/coupons/validate', { code }, token);
      expect(await validate()).toMatchObject(
        failure(400, 'INVALID_COUPON', 'Minimum order ৳1,500 required'),
      );
      expect(await validate('NOPE')).toMatchObject(
        failure(400, 'INVALID_COUPON', 'Invalid coupon code'),
      );
      await coupon.update({ expiresAt: daysFromNow(-0.5) });
      expect(await validate()).toMatchObject(failure(400, 'INVALID_COUPON', 'Coupon expired'));
    });

    it('needs a cart with something to buy', async () => {
      const empty = failure(400, 'EMPTY_CART');
      expect(await guest('/coupons/validate', { code: 'WELCOME10' })).toMatchObject(empty);
      const token = await guestCart(2);
      await CartItem.destroy({ where: {} });
      expect(await guest('/coupons/validate', { code: 'WELCOME10' }, token)).toMatchObject(empty);
    });

    it('stops code guessing', async () => {
      const shopper = await createClient(app, 'CUSTOMER');
      const guess = () => shopper.send('post', '/coupons/validate', { code: 'GUESS' });
      for (let count = 0; count < 30; count += 1) await guess();
      expect(await guess()).toMatchObject(failure(429, 'RATE_LIMITED'));
    });

    it('stays locked during a checkout, so that the usage limit holds', async () => {
      await coupon.update({ maxUses: 1 });
      const checkout = () =>
        getSequelize(app).transaction(async (transaction) => {
          const found = await app.get(CouponsService).apply('WELCOME10', 2000, transaction);
          await found.coupon.increment('usedCount', { transaction });
        });
      const results = await Promise.allSettled([checkout(), checkout(), checkout()]);
      expect(results.filter(({ status }) => status === 'fulfilled')).toHaveLength(1);
      expect((await coupon.reload()).usedCount).toBe(1);
    });
  });

  describe('admin', () => {
    let admin: Client;

    beforeEach(async () => {
      admin = await createClient(app);
    });

    const create = (body: object = {}) =>
      admin.send<{ id: number }>('post', '/admin/coupons', { ...welcome, ...body });

    it('creates, updates and deletes a coupon, with an audit trail', async () => {
      const created = await create({ code: ' eid-2026 ', maxUses: 100 });
      expect(created).toMatchObject({
        status: 201,
        body: {
          data: {
            code: 'EID-2026',
            discountValue: 10,
            maxDiscountCap: null,
            maxUses: 100,
            usedCount: 0,
            isActive: true,
          },
        },
      });
      const path = `/admin/coupons/${created.body.data.id}`;
      expect(await admin.send('patch', path, { isActive: false, maxUses: null })).toMatchObject({
        status: 200,
        body: { data: { code: 'EID-2026', isActive: false, maxUses: null } },
      });
      expect((await admin.send('get', '/admin/coupons')).body.data).toHaveLength(1);
      expect((await admin.send('delete', path)).status).toBe(200);
      expect(await admin.send('get', path)).toMatchObject(failure(404, 'COUPON_NOT_FOUND'));
      const logs = await AuditLog.findAll({ order: ['id'] });
      expect(logs.map(({ action }) => action)).toEqual([
        'COUPON_CREATE',
        'COUPON_UPDATE',
        'COUPON_DELETE',
      ]);
      expect(logs[1]!.payload).toMatchObject({
        before: { isActive: true },
        after: { isActive: false },
      });
    });

    it('refuses a duplicate code, ignoring case', async () => {
      await create();
      expect(await create({ code: 'welcome10' })).toMatchObject(failure(409, 'COUPON_CODE_TAKEN'));
    });

    it.each([
      [{ code: 'TEN OFF' }, 'code'],
      [{ discountValue: 0 }, 'discountValue'],
      [{ discountValue: 101 }, 'discountValue'],
      [{ startsAt: '2026-12-31T18:00' }, 'startsAt'], // no offset
      [{ expiresAt: 'soon' }, 'expiresAt'],
      [{ expiresAt: daysFromNow(-2) }, 'expiresAt'],
      [{ usedCount: 5 }, 'usedCount'],
    ])('rejects %j', async (body, field) => {
      expect(await create(body)).toMatchObject({
        status: 400,
        body: { error: { code: 'VALIDATION_ERROR', details: [{ field }] } },
      });
    });

    it('checks an update against the stored values', async () => {
      const { id } = (await create({ discountType: 'FIXED', discountValue: 300 })).body.data;
      for (const body of [{ discountType: 'PERCENTAGE' }, { expiresAt: daysFromNow(-2) }]) {
        expect(await admin.send('patch', `/admin/coupons/${id}`, body)).toMatchObject(
          failure(400, 'VALIDATION_ERROR'),
        );
      }
    });

    it('is closed to guests and customers', async () => {
      const customer = await createClient(app, 'CUSTOMER');
      expect(await customer.send('get', '/admin/coupons')).toMatchObject(failure(403, 'FORBIDDEN'));
      await request(app.getHttpServer()).get('/api/v1/admin/coupons').expect(401);
    });
  });
});

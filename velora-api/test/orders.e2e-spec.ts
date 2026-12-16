import { randomUUID } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import {
  Address,
  BlacklistedPhone,
  Brand,
  CartItem,
  Coupon,
  DeliveryZone,
  DeliveryZoneDistrict,
  InventoryMovement,
  Notification,
  Order,
  OrderAddress,
  OrderItem,
  OrderStatusHistory,
  ProductImage,
  StoreSetting,
  User,
  type Product,
  type ProductVariant,
} from '../src/database/models';
import type { MailMessage } from '../src/modules/mail/mail.service';
import {
  createClient,
  createProduct,
  createTaxonomy,
  createVariant,
  type Body,
  type Taxonomy,
} from './catalog-fixtures';
import { createTestApp, getSequelize, truncateTables } from './test-utils';

const DAY_MS = 24 * 60 * 60 * 1000;

interface OrderBody {
  id: number;
  orderNumber: string;
  subtotal: number;
  totalPayable: number;
  cartToken: string;
}

interface Sender {
  token?: string;
  bearer?: string;
  key?: string | null;
  ip?: string;
}

const address = {
  recipientName: 'Farhana Rahman',
  phone: '01712345678',
  division: 'Dhaka',
  district: 'Dhaka',
  area: 'Dhanmondi',
  streetAddress: 'House 14, Road 7/A, Flat 4B',
};
const sylhet = { division: 'Sylhet', district: 'Sylhet', area: 'Zindabazar' };

const times = <T>(count: number, run: (index: number) => Promise<T>) =>
  Promise.all(Array.from({ length: count }, (_, index) => run(index)));

describe('Orders', () => {
  let app: NestExpressApplication;
  let taxonomy: Taxonomy;
  let product: Product;
  let variant: ProductVariant;
  const sendMail = jest.fn<Promise<unknown>, [MailMessage]>();

  beforeAll(async () => {
    app = await createTestApp({ sendMail });
  });

  beforeEach(async () => {
    sendMail.mockReset().mockResolvedValue({});
    await truncateTables(getSequelize(app));
    await StoreSetting.create({ supportEmail: 'help@example.com', supportPhone: '01712345678' });
    const inside = await DeliveryZone.create({
      name: 'Inside Dhaka City',
      chargeBdt: 80,
      estimatedDays: '1-2 Business Days',
    });
    await DeliveryZoneDistrict.create({
      deliveryZoneId: inside.id,
      division: 'Dhaka',
      district: 'Dhaka',
    });
    await DeliveryZone.create({ name: 'Outside Dhaka', chargeBdt: 140, isDefaultOutside: true });
    taxonomy = await createTaxonomy();
    product = await createProduct(taxonomy);
    variant = await createVariant(taxonomy, {
      productId: product.id,
      sku: 'AR-BLK-30',
      price: 1000,
      stockQuantity: 50,
    });
  });

  // Emails are recorded after the response; don't let them reach the next test.
  afterEach(async () => {
    const orders = await Order.findAll();
    const withEmail = orders.filter(({ userId, guestEmail }) => userId ?? guestEmail);
    const expected = orders.length + withEmail.length;
    await waitFor(async () => (await Notification.count()) >= expected);
  });

  afterAll(() => app?.close());

  async function waitFor(done: () => Promise<boolean>): Promise<void> {
    for (let attempt = 0; attempt < 100; attempt += 1) {
      if (await done()) return;
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    throw new Error('Waited too long');
  }

  let ipCount = 0;
  function nextIp() {
    ipCount += 1; // rate limits are on
    return `10.4.${Math.floor(ipCount / 250)}.${(ipCount % 250) + 1}`;
  }

  async function post(path: string, body: object, { token, bearer, key, ip }: Sender = {}) {
    const req = request(app.getHttpServer()).post(`/api/v1${path}`);
    void req.set('X-Forwarded-For', ip ?? nextIp());
    if (token) void req.set('X-Cart-Token', token);
    if (bearer) void req.set('Authorization', `Bearer ${bearer}`);
    if (key) void req.set('Idempotency-Key', key);
    const res = await req.send(body);
    return { status: res.status, body: res.body as Body<OrderBody> };
  }

  async function cartWith(...items: [ProductVariant, number][]): Promise<string> {
    let token: string | undefined;
    for (const [{ id: variantId }, quantity] of items) {
      const { status, body } = await post('/cart/items', { variantId, quantity }, { token });
      expect(status).toBe(201);
      token = body.data.cartToken;
    }
    return token!;
  }

  const order = (values: object = {}, sender: Sender = {}) =>
    post('/orders', { ...address, ...values }, { key: randomUUID(), ...sender });

  const failure = (status: number, code: string) => ({
    status,
    body: { success: false, error: { code } },
  });

  const secondVariant = (values: Partial<ProductVariant['_creationAttributes']> = {}) =>
    createVariant(taxonomy, {
      productId: product.id,
      sku: 'AR-BLK-31',
      sizeId: taxonomy.eu31.id,
      price: 500,
      stockQuantity: 50,
      ...values,
    });

  const createCoupon = (values: Partial<Coupon['_creationAttributes']> = {}) =>
    Coupon.create({
      code: 'WELCOME10',
      discountType: 'PERCENTAGE',
      discountValue: 10,
      startsAt: new Date(Date.now() - DAY_MS),
      expiresAt: new Date(Date.now() + DAY_MS),
      ...values,
    });

  async function expectNothingOrdered(token?: string) {
    expect(await Order.count()).toBe(0);
    expect(await OrderItem.count()).toBe(0);
    expect(await InventoryMovement.count()).toBe(0);
    expect((await variant.reload()).stockQuantity).toBe(50);
    if (token) expect(await CartItem.count()).toBeGreaterThan(0);
  }

  describe('placing an order', () => {
    it('saves everything and answers as documented', async () => {
      await createCoupon();
      const brand = await Brand.create({ name: 'Acme', slug: 'acme' });
      await product.update({ brandId: brand.id });
      await ProductImage.create({
        productId: product.id,
        imagekitFileId: 'file',
        url: 'https://ik.example.com/shoe.jpg',
      });
      const token = await cartWith([variant, 2]);
      const { status, body } = await order(
        {
          email: 'Farhana@Example.com',
          postalCode: '1209',
          couponCode: 'welcome10',
          customerNote: 'Please call before arriving.',
          paymentMethod: 'COD',
        },
        { token },
      );
      const dhakaDay = new Date(Date.now() + 6 * 60 * 60 * 1000).toISOString().slice(0, 10);
      const orderNumber = `VLR-${dhakaDay.replaceAll('-', '')}-0001`;
      expect(status).toBe(201);
      expect(body).toEqual({
        success: true,
        data: {
          id: 1,
          orderNumber,
          status: 'PENDING',
          paymentMethod: 'COD',
          subtotal: 2000,
          discountAmount: 200,
          deliveryCharge: 80,
          totalPayable: 1880,
          createdAt: expect.any(String) as string,
        },
      });
      const saved = await Order.findByPk(1, {
        include: [OrderItem, OrderAddress, OrderStatusHistory],
        rejectOnEmpty: true,
      });
      expect(saved.toJSON()).toMatchObject({
        userId: null,
        guestEmail: 'farhana@example.com',
        couponId: 1,
        couponCodeSnapshot: 'WELCOME10',
        deliveryZoneId: 1,
        customerNote: 'Please call before arriving.',
        stockRestored: false,
        isCashCollected: false,
        items: [
          {
            productId: product.id,
            variantId: variant.id,
            productNameSnapshot: 'Air Runner Kids Sneaker',
            brandNameSnapshot: 'Acme',
            skuSnapshot: 'AR-BLK-30',
            sizeSnapshot: 'EU 30',
            colorSnapshot: 'Black',
            imageUrlSnapshot: 'https://ik.example.com/shoe.jpg',
            unitPrice: 1000,
            quantity: 2,
            lineTotal: 2000,
          },
        ],
        address: { ...address, postalCode: '1209' },
        history: [{ fromStatus: null, toStatus: 'PENDING', changedBy: null }],
      });
      expect((await variant.reload()).stockQuantity).toBe(48);
      expect((await InventoryMovement.findAll()).map((row) => row.toJSON())).toMatchObject([
        {
          variantId: variant.id,
          orderId: 1,
          movementType: 'ORDER_RESERVE',
          previousStock: 50,
          changeAmount: -2,
          newStock: 48,
        },
      ]);
      expect((await Coupon.findByPk(1))?.usedCount).toBe(1);
      expect(await CartItem.count()).toBe(0);
    });

    it('belongs to the customer who is logged in', async () => {
      const { token: bearer, userId } = await createClient(app, 'CUSTOMER');
      await post('/cart/items', { variantId: variant.id, quantity: 1 }, { bearer });
      expect((await order({}, { bearer })).status).toBe(201);
      expect(await Order.findOne()).toMatchObject({ userId, guestEmail: null });
      expect(await OrderStatusHistory.findOne()).toMatchObject({ changedBy: userId });
    });

    it('keeps its snapshots when the product changes', async () => {
      await order({}, { token: await cartWith([variant, 1]) });
      await product.update({ name: 'Renamed' });
      await variant.update({ price: 9999, sku: 'NEW' });
      expect(await OrderItem.findOne()).toMatchObject({
        productNameSnapshot: 'Air Runner Kids Sneaker',
        skuSnapshot: 'AR-BLK-30',
        unitPrice: 1000,
      });
    });

    it('charges the sale price', async () => {
      await variant.update({ salePrice: 750.5 });
      const { body } = await order({}, { token: await cartWith([variant, 2]) });
      expect(body.data).toMatchObject({ subtotal: 1501, totalPayable: 1581 });
    });
  });

  describe('claiming a guest order', () => {
    const claim = (bearer: string | undefined, key: string) =>
      post('/orders/claim', {}, { bearer, key });

    async function guestOrder() {
      const key = randomUUID();
      // With an email: a claimed order without one would look like it still has to get it.
      const values = { email: 'farhana@example.com', postalCode: '1209' };
      const { body } = await order(values, { key, token: await cartWith([variant, 1]) });
      return { key, orderNumber: body.data.orderNumber };
    }

    it('gives the order to the customer and saves its address as the default', async () => {
      const { key, orderNumber } = await guestOrder();
      const { token, userId } = await createClient(app, 'CUSTOMER');
      expect(await claim(token, key)).toMatchObject({
        status: 200,
        body: { data: { orderNumber } },
      });
      expect(await Order.findOne()).toMatchObject({ userId });
      const saved = { ...address, postalCode: '1209', userId, isDefault: true };
      expect(await Address.findAll()).toMatchObject([saved]);
    });

    it('changes nothing the second time', async () => {
      const { key } = await guestOrder();
      const { token } = await createClient(app, 'CUSTOMER');
      const results = await times(3, () => claim(token, key));
      expect(results.map(({ status }) => status)).toEqual([200, 200, 200]);
      expect(await Address.count()).toBe(1);
    });

    it('keeps the addresses the customer already has', async () => {
      const { key } = await guestOrder();
      const { token, userId } = await createClient(app, 'CUSTOMER');
      await Address.create({ ...address, userId, area: 'Banani' });
      expect((await claim(token, key)).status).toBe(200);
      expect(await Address.findAll()).toMatchObject([{ area: 'Banani' }]);
    });

    it("refuses someone else's order and unknown keys alike", async () => {
      const { key } = await guestOrder();
      const owner = await createClient(app, 'CUSTOMER');
      const other = await createClient(app, 'CUSTOMER');
      await claim(owner.token, key);
      const notFound = failure(404, 'ORDER_NOT_FOUND');
      expect(await claim(other.token, key)).toMatchObject(notFound);
      expect(await claim(other.token, randomUUID())).toMatchObject(notFound);
      expect(await claim(other.token, 'x')).toMatchObject(failure(400, 'INVALID_IDEMPOTENCY_KEY'));
      expect(await Order.findOne()).toMatchObject({ userId: owner.userId });
    });

    it('is only for customers', async () => {
      const { key } = await guestOrder();
      const admin = await createClient(app, 'ADMIN');
      expect((await claim(undefined, key)).status).toBe(401);
      expect((await claim(admin.token, key)).status).toBe(403);
      expect(await Order.findOne()).toMatchObject({ userId: null });
    });
  });

  describe('validation', () => {
    it('names the missing fields (TC-CHK-01)', async () => {
      const token = await cartWith([variant, 1]);
      const res = await order({ recipientName: undefined, streetAddress: ' ' }, { token });
      expect(res).toMatchObject(failure(400, 'VALIDATION_ERROR'));
      expect(res.body.error?.details).toMatchObject([
        { field: 'recipientName' },
        { field: 'streetAddress' },
      ]);
      await expectNothingOrdered(token);
    });

    it.each(['01112345678', '0171234', undefined])(
      'rejects phone %p (TC-CHK-02)',
      async (phone) => {
        const res = await order({ phone });
        expect(res).toMatchObject(failure(400, 'INVALID_BD_PHONE'));
        expect(res.body.error?.details).toMatchObject([{ field: 'phone' }]);
      },
    );

    it('normalizes the phone (TC-CHK-03)', async () => {
      await order({ phone: '+8801712345678' }, { token: await cartWith([variant, 1]) });
      expect((await OrderAddress.findOne())?.phone).toBe('01712345678');
    });

    it.each(['BKASH', 'CARD', 'cod', '', null])(
      'rejects payment method %p (TC-CHK-07)',
      async (paymentMethod) => {
        const token = await cartWith([variant, 1]);
        const res = await order({ paymentMethod }, { token });
        expect(res).toMatchObject(failure(400, 'INVALID_PAYMENT_METHOD'));
        await expectNothingOrdered(token);
      },
    );

    it('reports several kinds of errors together', async () => {
      const res = await order({ phone: '1', paymentMethod: 'CARD' });
      expect(res).toMatchObject(failure(400, 'VALIDATION_ERROR'));
      expect(res.body.error?.details).toHaveLength(2);
    });

    it('rejects a district outside its division', async () => {
      const res = await order({ district: 'Sylhet' }, { token: await cartWith([variant, 1]) });
      expect(res).toMatchObject(failure(400, 'INVALID_DISTRICT'));
    });

    it.each([null, 'abc', '550e8400-e29b-11d4-a716-446655440000'])(
      'rejects idempotency key %p',
      async (key) => {
        const res = await order({}, { token: await cartWith([variant, 1]), key });
        expect(res).toMatchObject(failure(400, 'INVALID_IDEMPOTENCY_KEY'));
      },
    );

    it('rejects an empty or missing cart', async () => {
      const token = await cartWith([variant, 1]);
      await CartItem.destroy({ where: {} });
      expect(await order({}, { token })).toMatchObject(failure(400, 'EMPTY_CART'));
      expect(await order()).toMatchObject(failure(400, 'EMPTY_CART'));
    });

    it('allows 5 orders per IP address in 15 minutes', async () => {
      const ip = '10.99.0.1';
      for (let count = 0; count < 5; count += 1) {
        expect((await order({}, { ip })).status).toBe(400);
      }
      expect(await order({}, { ip })).toMatchObject(failure(429, 'RATE_LIMITED'));
    });
  });

  describe('delivery and limits', () => {
    it.each([
      ['inside Dhaka', {}, 2, 80],
      ['outside Dhaka', sylhet, 2, 140],
      ['above the free delivery threshold', sylhet, 4, 0],
    ])('charges for delivery %s (TC-CHK-04)', async (_name, place, quantity, deliveryCharge) => {
      const { body } = await order(place, { token: await cartWith([variant, quantity]) });
      expect(body.data).toMatchObject({
        deliveryCharge,
        totalPayable: quantity * 1000 + deliveryCharge,
      });
    });

    it('stops orders above the cash limit (TC-CHK-08)', async () => {
      await variant.update({ price: 28_000 });
      const token = await cartWith([variant, 1]);
      expect(await order({}, { token })).toMatchObject(failure(400, 'COD_CAP_EXCEEDED'));
      await expectNothingOrdered(token);
    });

    it('allows exactly the limits, but not one item more', async () => {
      await variant.update({ price: 2500 });
      const token = await cartWith([variant, 10]);
      expect((await order({}, { token })).body.data.totalPayable).toBe(25_000);
      await variant.update({ price: 100 });
      const tooMany = await cartWith([variant, 11]);
      expect(await order({}, { token: tooMany })).toMatchObject(failure(400, 'COD_CAP_EXCEEDED'));
    });

    it('rejects a blacklisted phone (TC-CHK-08)', async () => {
      const { userId } = await createClient(app);
      await BlacklistedPhone.create({ phone: '01900000000', reason: 'Fake', createdBy: userId });
      const token = await cartWith([variant, 1]);
      expect(await order({ phone: '+8801900000000' }, { token })).toMatchObject(
        failure(403, 'PHONE_BLACKLISTED'),
      );
      await expectNothingOrdered(token);
    });

    it('undoes everything when the coupon is invalid', async () => {
      const token = await cartWith([variant, 1]);
      expect(await order({ couponCode: 'NOPE' }, { token })).toMatchObject(
        failure(400, 'INVALID_COUPON'),
      );
      await expectNothingOrdered(token);
    });
  });

  describe('stock', () => {
    it('sells the last item once to 10 customers at the same time (TC-CHK-05)', async () => {
      const tokens = await times(10, () => cartWith([variant, 1]));
      await variant.update({ stockQuantity: 1 });
      const results = await times(10, (index) =>
        order({ phone: `0171234567${index}` }, { token: tokens[index] }),
      );
      const statuses = results.map(({ status }) => status).sort();
      expect(statuses).toEqual([201, ...Array<number>(9).fill(409)]);
      for (const res of results.filter(({ status }) => status === 409)) {
        expect(res).toMatchObject(failure(409, 'INSUFFICIENT_STOCK'));
      }
      expect((await variant.reload()).stockQuantity).toBe(0);
      expect(await Order.count()).toBe(1);
      expect(await InventoryMovement.count()).toBe(1);
    });

    it('lists every item that is unavailable', async () => {
      const other = await secondVariant();
      const token = await cartWith([variant, 3], [other, 1]);
      await variant.update({ stockQuantity: 2 });
      await other.update({ isActive: false });
      const res = await order({}, { token });
      expect(res).toMatchObject(failure(409, 'INSUFFICIENT_STOCK'));
      expect(res.body.error?.details).toEqual([
        { variantId: variant.id, requested: 3, available: 2 },
        { variantId: other.id, requested: 1, available: 0 },
      ]);
      expect(await Order.count()).toBe(0);
      expect(await CartItem.count()).toBe(2);
    });

    it('rejects an archived or deleted product', async () => {
      const token = await cartWith([variant, 1]);
      await product.update({ status: 'ARCHIVED' });
      expect(await order({}, { token })).toMatchObject(failure(409, 'INSUFFICIENT_STOCK'));
      await product.update({ status: 'ACTIVE' });
      await product.destroy();
      expect(await order({}, { token })).toMatchObject(failure(409, 'INSUFFICIENT_STOCK'));
    });

    it('does not deadlock when carts hold the same items in another order', async () => {
      const other = await secondVariant();
      const tokens = await times(8, (index) =>
        index % 2 ? cartWith([variant, 1], [other, 1]) : cartWith([other, 1], [variant, 1]),
      );
      const results = await times(8, (index) =>
        order({ phone: `0171234567${index}` }, { token: tokens[index] }),
      );
      expect(results.map(({ status }) => status)).toEqual(Array(8).fill(201));
      expect((await variant.reload()).stockQuantity).toBe(42);
      expect((await other.reload()).stockQuantity).toBe(42);
    });

    it('gives the last use of a coupon to one order', async () => {
      const coupon = await createCoupon({ maxUses: 1 });
      const tokens = await times(2, () => cartWith([variant, 1]));
      const results = await times(2, (index) =>
        order({ phone: `0171234567${index}`, couponCode: 'WELCOME10' }, { token: tokens[index] }),
      );
      expect(results.map(({ status }) => status).sort()).toEqual([201, 400]);
      expect((await coupon.reload()).usedCount).toBe(1);
      expect((await variant.reload()).stockQuantity).toBe(49);
    });

    it('keeps counting after order 9999 of a day', async () => {
      const place = async (phone: string) =>
        (await order({ phone }, { token: await cartWith([variant, 1]) })).body.data.orderNumber;
      const first = await place('01712345671');
      const start = first.slice(0, -4);
      await Order.update({ orderNumber: `${start}9999` }, { where: { orderNumber: first } });
      expect(await place('01712345672')).toBe(`${start}10000`);
      expect(await place('01712345673')).toBe(`${start}10001`);
    });

    it('numbers orders without gaps when they arrive together', async () => {
      const tokens = await times(10, () => cartWith([variant, 1]));
      const results = await times(10, (index) =>
        order({ phone: `0171234567${index}` }, { token: tokens[index] }),
      );
      expect(
        results.map(({ body }) => Number(body.data.orderNumber.slice(-4))).sort((a, b) => a - b),
      ).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    });
  });

  describe('duplicates', () => {
    it('returns the first order for the same key (TC-CHK-06)', async () => {
      const token = await cartWith([variant, 1]);
      const key = randomUUID();
      const first = await order({}, { token, key });
      const again = await order({}, { token, key });
      expect(first.status).toBe(201);
      expect(again).toEqual({ status: 200, body: first.body });
      expect(await Order.count()).toBe(1);
      expect((await variant.reload()).stockQuantity).toBe(49);
    });

    it('creates one order for a key sent several times at once', async () => {
      const token = await cartWith([variant, 1]);
      const key = randomUUID();
      const results = await times(5, () => order({}, { token, key }));
      expect(results.map(({ status }) => status).sort()).toEqual([200, 200, 200, 200, 201]);
      expect(new Set(results.map(({ body }) => body.data.id)).size).toBe(1);
      expect((await variant.reload()).stockQuantity).toBe(49);
    });

    it('creates one order for a key sent from two carts at once', async () => {
      const tokens = [await cartWith([variant, 1]), await cartWith([variant, 2])];
      const key = randomUUID();
      const results = await times(2, (index) => order({}, { token: tokens[index], key }));
      expect(results.map(({ status }) => status).sort()).toEqual([200, 201]);
      expect(await Order.count()).toBe(1);
      expect(await InventoryMovement.count()).toBe(1);
    });

    it('rejects the same phone and cart total within 2 minutes', async () => {
      await order({}, { token: await cartWith([variant, 1]) });
      const token = await cartWith([variant, 1]);
      expect(await order({}, { token })).toMatchObject(failure(409, 'DUPLICATE_ORDER'));
      expect(await CartItem.count()).toBe(1);
      expect((await variant.reload()).stockQuantity).toBe(49);

      // Another total or phone is fine.
      expect((await order({}, { token: await cartWith([variant, 2]) })).status).toBe(201);
      const other = await cartWith([variant, 1]);
      expect((await order({ phone: '01812345678' }, { token: other })).status).toBe(201);

      const past = new Date(Date.now() - 121_000);
      await Order.update({ createdAt: past }, { where: { id: 1 }, silent: true });
      expect((await order({}, { token })).status).toBe(201);
    });

    it('lets a customer order again after cancelling', async () => {
      await order({}, { token: await cartWith([variant, 1]) });
      await Order.update({ status: 'CANCELLED' }, { where: {} });
      expect((await order({}, { token: await cartWith([variant, 1]) })).status).toBe(201);
    });
  });

  describe('preview', () => {
    const { division, district, area } = address;
    const preview = (body: object, token?: string) => post('/orders/preview', body, { token });

    it('shows what the order will cost and saves nothing', async () => {
      const coupon = await createCoupon();
      const token = await cartWith([variant, 2]);
      const place = { division, district, area, couponCode: 'welcome10' };
      const expected = {
        subtotal: 2000,
        discountAmount: 200,
        deliveryCharge: 80,
        totalPayable: 1880,
      };
      expect(await preview(place, token)).toEqual({
        status: 200,
        body: {
          success: true,
          data: {
            ...expected,
            itemsCount: 2,
            couponCode: 'WELCOME10',
            deliveryZone: { name: 'Inside Dhaka City', estimatedDays: '1-2 Business Days' },
          },
        },
      });
      await expectNothingOrdered(token);
      expect((await coupon.reload()).usedCount).toBe(0);
      const { body } = await order({ couponCode: 'WELCOME10' }, { token });
      expect(body.data).toMatchObject(expected);
    });

    it('fails for the same reasons as the order', async () => {
      const place = { division, district, area };
      expect(await preview(place)).toMatchObject(failure(400, 'EMPTY_CART'));
      const token = await cartWith([variant, 11]);
      expect(await preview(place, token)).toMatchObject(failure(400, 'COD_CAP_EXCEEDED'));
      expect(await preview({ ...place, couponCode: 'NOPE' }, token)).toMatchObject(
        failure(400, 'INVALID_COUPON'),
      );
      expect(await preview({ ...place, district: 'Sylhet' }, token)).toMatchObject(
        failure(400, 'INVALID_DISTRICT'),
      );
      await variant.update({ stockQuantity: 1 });
      expect(await preview(place, token)).toMatchObject(failure(409, 'INSUFFICIENT_STOCK'));
    });
  });

  describe('emails', () => {
    const notifications = async (count: number) => {
      await waitFor(async () => (await Notification.count()) >= count);
      return Notification.findAll({ order: ['templateType'] });
    };

    it('go to the customer and the store owner', async () => {
      const token = await cartWith([variant, 1]);
      const { body } = await order({ email: 'farhana@example.com' }, { token });
      expect(await notifications(2)).toMatchObject([
        {
          orderId: 1,
          recipientEmail: 'owner@example.com',
          templateType: 'NEW_ORDER_ALERT',
          status: 'SENT',
          errorMessage: null,
        },
        {
          orderId: 1,
          recipientEmail: 'farhana@example.com',
          templateType: 'ORDER_CONFIRMATION',
          status: 'SENT',
        },
      ]);
      expect(sendMail.mock.calls.map(([{ to }]) => to).sort()).toEqual([
        'farhana@example.com',
        'owner@example.com',
      ]);
      for (const [{ text }] of sendMail.mock.calls) expect(text).toContain(body.data.orderNumber);
    });

    it('use the account email when the customer typed none', async () => {
      const { token: bearer, userId } = await createClient(app, 'CUSTOMER');
      await post('/cart/items', { variantId: variant.id, quantity: 1 }, { bearer });
      await order({}, { bearer });
      const [, confirmation] = await notifications(2);
      expect(confirmation?.recipientEmail).toBe((await User.findByPk(userId))?.email);
    });

    it('skip a guest without an email', async () => {
      await order({}, { token: await cartWith([variant, 1]) });
      expect(await notifications(1)).toMatchObject([{ templateType: 'NEW_ORDER_ALERT' }]);
      expect(sendMail).toHaveBeenCalledTimes(1);
    });

    it('never fail the order', async () => {
      sendMail.mockRejectedValue(new Error('SMTP is down'));
      const token = await cartWith([variant, 1]);
      expect((await order({ email: 'farhana@example.com' }, { token })).status).toBe(201);
      const failed = { status: 'FAILED', errorMessage: 'SMTP is down' };
      expect(await notifications(2)).toMatchObject([failed, failed]);
      expect(await Order.count()).toBe(1);
    });
  });
});

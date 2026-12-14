import { randomUUID } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import {
  AuditLog,
  Coupon,
  InventoryMovement,
  Notification,
  Order,
  OrderAddress,
  OrderItem,
  OrderStatusHistory,
  StoreSetting,
  type Product,
  type ProductVariant,
} from '../src/database/models';
import type { OrderStatus } from '../src/database/models/order.model';
import type { MailMessage } from '../src/modules/mail/mail.service';
import {
  createClient,
  createProduct,
  createTaxonomy,
  createVariant,
  type Client,
} from './catalog-fixtures';
import { createTestApp, getSequelize, truncateTables } from './test-utils';

interface ListedOrder {
  id: number;
  orderNumber: string;
  itemsCount: number;
}

describe('Order management', () => {
  let app: NestExpressApplication;
  let admin: Client;
  let product: Product;
  let variant: ProductVariant;
  let other: ProductVariant;
  const sendMail = jest.fn<Promise<unknown>, [MailMessage]>();
  const sendTags = jest.fn<Promise<void>, [string[]]>();

  beforeAll(async () => {
    app = await createTestApp({ sendMail, sendTags });
  });

  beforeEach(async () => {
    sendMail.mockReset().mockResolvedValue({});
    sendTags.mockReset().mockResolvedValue();
    await truncateTables(getSequelize(app));
    await StoreSetting.create({ supportEmail: 'help@example.com', supportPhone: '01712345678' });
    admin = await createClient(app);
    const taxonomy = await createTaxonomy();
    product = await createProduct(taxonomy);
    variant = await createVariant(taxonomy, {
      productId: product.id,
      sku: 'AR-30',
      stockQuantity: 3,
    });
    other = await createVariant(taxonomy, {
      productId: product.id,
      sku: 'AR-31',
      sizeId: taxonomy.eu31.id,
      stockQuantity: 0,
    });
  });

  afterAll(() => app?.close());

  let orderCount = 0;

  /** An order for 2 of `variant` and 1 of `other`, whose stock is already deducted. */
  async function createOrder(
    values: Partial<Order['_creationAttributes']> = {},
    address: Partial<OrderAddress['_creationAttributes']> = {},
  ): Promise<Order> {
    orderCount += 1;
    const order = await Order.create({
      orderNumber: `VLR-20261211-${String(orderCount).padStart(4, '0')}`,
      idempotencyKey: randomUUID(),
      subtotal: 3000,
      deliveryCharge: 80,
      totalPayable: 3080,
      ...values,
    });
    const item = (of: ProductVariant, quantity: number) => ({
      orderId: order.id,
      productId: product.id,
      variantId: of.id,
      productNameSnapshot: 'Air Runner',
      skuSnapshot: of.sku,
      sizeSnapshot: 'EU 30',
      colorSnapshot: 'Black',
      unitPrice: 1000,
      quantity,
      lineTotal: 1000 * quantity,
    });
    await OrderItem.bulkCreate([item(other, 1), item(variant, 2)]);
    await OrderAddress.create({
      orderId: order.id,
      recipientName: 'Farhana Rahman',
      phone: '01712345678',
      division: 'Dhaka',
      district: 'Dhaka',
      area: 'Dhanmondi',
      streetAddress: 'House 14',
      ...address,
    });
    await OrderStatusHistory.create({ orderId: order.id, toStatus: 'PENDING' });
    return order;
  }

  const setStatus = (order: Order, status: OrderStatus, values: object = {}) =>
    admin.send('patch', `/admin/orders/${order.id}/status`, { status, ...values });

  const failure = (status: number, code: string) => ({
    status,
    body: { success: false, error: { code } },
  });

  async function expectStock(first: number, second: number) {
    expect((await variant.reload()).stockQuantity).toBe(first);
    expect((await other.reload()).stockQuantity).toBe(second);
  }

  async function notifications(count: number): Promise<Notification[]> {
    for (let attempt = 0; attempt < 100; attempt += 1) {
      if ((await Notification.count()) >= count) break;
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    return Notification.findAll({ order: ['id'] });
  }

  it('is only for the admin', async () => {
    const order = await createOrder();
    const customer = await createClient(app, 'CUSTOMER');
    const path = `/admin/orders/${order.id}`;
    const responses = [
      await customer.send('get', '/admin/orders'),
      await customer.send('get', path),
      await customer.send('patch', `${path}/status`, { status: 'CONFIRMED' }),
      await customer.send('patch', `${path}/cash-collection`, { isCashCollected: true }),
    ];
    expect(responses.map(({ status }) => status)).toEqual([403, 403, 403, 403]);
  });

  describe('the list', () => {
    const list = async (query = '') => {
      const { status, body } = await admin.send<ListedOrder[]>('get', `/admin/orders${query}`);
      expect(status).toBe(200);
      return body;
    };
    const ids = async (query: string) => (await list(query)).data.map(({ id }) => id);

    it('shows the newest first, without the idempotency key', async () => {
      const [first, second] = [await createOrder(), await createOrder()];
      const { data, meta } = await list('?limit=1');
      expect(meta).toEqual({ page: 1, limit: 1, total: 2, totalPages: 2 });
      expect(data).toMatchObject([
        {
          id: second.id,
          orderNumber: second.orderNumber,
          status: 'PENDING',
          totalPayable: 3080,
          itemsCount: 3,
          isCashCollected: false,
          address: { recipientName: 'Farhana Rahman', phone: '01712345678', district: 'Dhaka' },
        },
      ]);
      expect(JSON.stringify(data)).not.toContain(second.idempotencyKey);
      expect(await ids('?limit=1&page=2')).toEqual([first.id]);
    });

    it('filters by one or more statuses, and by cash', async () => {
      const pending = await createOrder();
      const cancelled = await createOrder({ status: 'CANCELLED' });
      const returned = await createOrder({ status: 'RETURNED' });
      const paid = await createOrder({ status: 'DELIVERED', isCashCollected: true });
      expect(await ids('?status=PENDING')).toEqual([pending.id]);
      expect(await ids('?status=CANCELLED,RETURNED')).toEqual([returned.id, cancelled.id]);
      expect(await ids('?cashCollected=true')).toEqual([paid.id]);
      expect(await ids('?cashCollected=false&status=DELIVERED')).toEqual([]);
      expect(await admin.send('get', '/admin/orders?status=LOST')).toMatchObject(
        failure(400, 'VALIDATION_ERROR'),
      );
    });

    it('finds an order by its number or phone, however the phone is typed', async () => {
      const mine = await createOrder({}, { phone: '01812345678' });
      await createOrder();
      for (const q of [
        mine.orderNumber,
        mine.orderNumber.toLowerCase(),
        '018123',
        '01812-345678',
      ]) {
        expect(await ids(`?q=${encodeURIComponent(q)}`)).toEqual([mine.id]);
      }
      expect(await ids(`?q=${encodeURIComponent('+88 01812345678')}`)).toEqual([mine.id]);
      expect(await ids('?q=%25')).toEqual([]);
    });

    it('filters by days in Dhaka', async () => {
      const late = await createOrder({ createdAt: new Date('2026-12-10T17:59:59Z') });
      const early = await createOrder({ createdAt: new Date('2026-12-10T18:00:00Z') });
      expect(await ids('?from=2026-12-11&to=2026-12-11')).toEqual([early.id]);
      expect(await ids('?to=2026-12-10')).toEqual([late.id]);
    });
  });

  describe('the details', () => {
    it('hold all that the page and the invoice need', async () => {
      const order = await createOrder({ customerNote: 'Call first', guestEmail: 'f@example.com' });
      await setStatus(order, 'CONFIRMED', { note: 'Verified by phone' });
      const { status, body } = await admin.send('get', `/admin/orders/${order.id}`);
      expect(status).toBe(200);
      expect(body.data).toMatchObject({
        orderNumber: order.orderNumber,
        status: 'CONFIRMED',
        nextStatuses: ['PROCESSING', 'CANCELLED'],
        paymentMethod: 'COD',
        customerNote: 'Call first',
        guestEmail: 'f@example.com',
        user: null,
        items: [{ skuSnapshot: 'AR-31' }, { skuSnapshot: 'AR-30', quantity: 2, lineTotal: 2000 }],
        address: { phone: '01712345678', streetAddress: 'House 14' },
        history: [
          { fromStatus: null, toStatus: 'PENDING', changedByUser: null },
          {
            fromStatus: 'PENDING',
            toStatus: 'CONFIRMED',
            note: 'Verified by phone',
            changedByUser: { id: admin.userId, fullName: 'Store Owner', role: 'ADMIN' },
          },
        ],
        store: { storeName: 'VELORA', supportPhone: '01712345678' },
      });
      const text = JSON.stringify(body);
      expect(text).not.toContain(order.idempotencyKey);
      expect(text).not.toContain('passwordHash');
    });

    it('respond 404 for an unknown order', async () => {
      const notFound = failure(404, 'ORDER_NOT_FOUND');
      expect(await admin.send('get', '/admin/orders/99')).toMatchObject(notFound);
      expect(
        await admin.send('patch', '/admin/orders/99/status', { status: 'CONFIRMED' }),
      ).toMatchObject(notFound);
    });
  });

  describe('the status', () => {
    it('can be confirmed, with history, audit log and email (TC-ORD-02)', async () => {
      const order = await createOrder({ guestEmail: 'farhana@example.com' });
      const { status, body } = await setStatus(order, 'CONFIRMED', { note: 'Verified by phone' });
      expect(status).toBe(200);
      expect(body.data).toEqual({
        id: order.id,
        orderNumber: order.orderNumber,
        status: 'CONFIRMED',
        courierName: null,
        trackingCode: null,
        stockRestored: false,
      });
      expect(await OrderStatusHistory.findOne({ order: [['id', 'DESC']] })).toMatchObject({
        orderId: order.id,
        fromStatus: 'PENDING',
        toStatus: 'CONFIRMED',
        changedBy: admin.userId,
        note: 'Verified by phone',
      });
      expect(await AuditLog.findAll()).toMatchObject([
        {
          adminId: admin.userId,
          action: 'ORDER_STATUS_UPDATE',
          entityType: 'order',
          entityId: order.id,
          payload: { from: 'PENDING', to: 'CONFIRMED' },
        },
      ]);
      expect(await notifications(1)).toMatchObject([
        {
          orderId: order.id,
          recipientEmail: 'farhana@example.com',
          templateType: 'ORDER_CONFIRMED',
          status: 'SENT',
        },
      ]);
      // The note is for the admin only.
      expect(sendMail.mock.calls[0]![0].text).not.toContain('Verified by phone');
      await expectStock(3, 0);
    });

    it('goes all the way to delivered, keeping the courier', async () => {
      const order = await createOrder({ guestEmail: 'farhana@example.com' });
      const courier = { courierName: 'Steadfast Courier', trackingCode: 'SF-BD-889231' };
      await setStatus(order, 'CONFIRMED');
      await setStatus(order, 'PROCESSING');
      expect((await setStatus(order, 'SHIPPED', courier)).body.data).toMatchObject(courier);
      expect((await setStatus(order, 'DELIVERED')).body.data).toMatchObject({
        status: 'DELIVERED',
        stockRestored: false,
        ...courier,
      });
      await notifications(4);
      const shipped = sendMail.mock.calls.find(([{ text }]) => text.includes('SF-BD-889231'));
      expect(shipped?.[0].text).toContain('Steadfast Courier');
      await expectStock(3, 0);
    });

    it.each<[OrderStatus, OrderStatus, string]>([
      ['PROCESSING', 'CANCELLED', 'ORDER_CANCEL_RESTORE'],
      ['SHIPPED', 'FAILED_DELIVERY', 'ORDER_FAILED_RESTORE'],
      ['DELIVERED', 'RETURNED', 'ORDER_RETURN_RESTORE'],
    ])('restores the stock once from %s to %s (TC-ORD-05)', async (from, to, movementType) => {
      const order = await createOrder({ status: from });
      const responses = await Promise.all([1, 2, 3].map(() => setStatus(order, to)));
      expect(responses.map(({ status }) => status).sort()).toEqual([200, 400, 400]);
      await expectStock(5, 1);
      expect(await InventoryMovement.findAll({ order: ['id'] })).toMatchObject([
        {
          variantId: variant.id,
          orderId: order.id,
          adminId: admin.userId,
          movementType,
          previousStock: 3,
          changeAmount: 2,
          newStock: 5,
        },
        { variantId: other.id, previousStock: 0, changeAmount: 1, newStock: 1 },
      ]);
      expect((await order.reload()).stockRestored).toBe(true);
      expect(sendTags).toHaveBeenCalled(); // `other` is back in stock
    });

    it('never restores stock that is already back', async () => {
      const order = await createOrder({ status: 'PROCESSING', stockRestored: true });
      expect((await setStatus(order, 'CANCELLED')).status).toBe(200);
      await expectStock(3, 0);
      expect(await InventoryMovement.count()).toBe(0);
    });

    it('restores the stock of a deleted product', async () => {
      const order = await createOrder();
      await product.destroy();
      expect((await setStatus(order, 'CANCELLED')).status).toBe(200);
      await expectStock(5, 1);
    });

    it.each<[OrderStatus, OrderStatus]>([
      ['CANCELLED', 'SHIPPED'],
      ['PENDING', 'SHIPPED'],
      ['PENDING', 'PENDING'],
      ['SHIPPED', 'CANCELLED'],
      ['RETURNED', 'DELIVERED'],
    ])('cannot go from %s to %s (TC-ORD-06)', async (from, to) => {
      const order = await createOrder({ status: from });
      expect(await setStatus(order, to)).toMatchObject(failure(400, 'INVALID_STATUS_TRANSITION'));
      expect((await order.reload()).status).toBe(from);
      expect(await OrderStatusHistory.count()).toBe(1);
      expect(await AuditLog.count()).toBe(0);
      await expectStock(3, 0);
    });

    it('does not deadlock when orders for the same items are cancelled together', async () => {
      const orders = [];
      for (let i = 0; i < 6; i += 1) orders.push(await createOrder());
      const responses = await Promise.all(orders.map((order) => setStatus(order, 'CANCELLED')));
      expect(responses.map(({ status }) => status)).toEqual(Array(6).fill(200));
      await expectStock(15, 6);
    });

    it('gives a coupon use back only when the order is cancelled', async () => {
      const coupon = await Coupon.create({
        code: 'WELCOME10',
        discountType: 'PERCENTAGE',
        discountValue: 10,
        maxUses: 5,
        usedCount: 5,
        startsAt: new Date('2026-01-01'),
        expiresAt: new Date('2030-01-01'),
      });
      const couponId = coupon.id;
      await setStatus(await createOrder({ couponId, status: 'SHIPPED' }), 'FAILED_DELIVERY');
      await setStatus(await createOrder({ couponId, status: 'DELIVERED' }), 'RETURNED');
      expect((await coupon.reload()).usedCount).toBe(5);
      await setStatus(await createOrder({ couponId }), 'CANCELLED');
      expect((await coupon.reload()).usedCount).toBe(4);
    });

    it('changes even when the email fails', async () => {
      sendMail.mockRejectedValue(new Error('SMTP is down'));
      const order = await createOrder({ guestEmail: 'farhana@example.com' });
      expect((await setStatus(order, 'CONFIRMED')).status).toBe(200);
      expect(await notifications(1)).toMatchObject([
        { status: 'FAILED', errorMessage: 'SMTP is down' },
      ]);
    });
  });

  describe('cash collection', () => {
    const collect = (order: Order, values: object = { isCashCollected: true }) =>
      admin.send('patch', `/admin/orders/${order.id}/cash-collection`, values);

    it('records the amount and time, and the audit log (TC-ADM-05)', async () => {
      const order = await createOrder({ status: 'DELIVERED' });
      const cashCollectedAt = '2026-12-11T10:00:00.000Z';
      const values = { isCashCollected: true, cashCollectedAmount: 3000.5, cashCollectedAt };
      const { status, body } = await collect(order, values);
      expect(status).toBe(200);
      expect(body.data).toEqual({ id: order.id, orderNumber: order.orderNumber, ...values });
      expect(await AuditLog.findAll()).toMatchObject([
        {
          action: 'ORDER_CASH_COLLECTION',
          entityId: order.id,
          payload: { before: { isCashCollected: false }, after: values },
        },
      ]);
    });

    it('means the full amount, now, unless told otherwise', async () => {
      const order = await createOrder({ status: 'DELIVERED' });
      const { body } = await collect(order);
      expect(body.data.cashCollectedAmount).toBe(3080);
      const age = Date.now() - new Date(body.data.cashCollectedAt as string).getTime();
      expect(Math.abs(age)).toBeLessThan(10_000);
    });

    it('can be undone', async () => {
      const order = await createOrder({ status: 'DELIVERED' });
      await collect(order);
      expect((await collect(order, { isCashCollected: false })).body.data).toMatchObject({
        isCashCollected: false,
        cashCollectedAmount: null,
        cashCollectedAt: null,
      });
    });

    it('is only for delivered orders', async () => {
      for (const status of ['PENDING', 'SHIPPED', 'CANCELLED', 'RETURNED'] as const) {
        const order = await createOrder({ status });
        expect(await collect(order)).toMatchObject(failure(400, 'CASH_COLLECTION_NOT_ALLOWED'));
      }
    });

    it('rejects bad amounts and future times', async () => {
      const order = await createOrder({ status: 'DELIVERED' });
      const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
      for (const values of [
        {},
        { isCashCollected: true, cashCollectedAmount: -1 },
        { isCashCollected: true, cashCollectedAt: tomorrow },
      ]) {
        expect(await collect(order, values)).toMatchObject(failure(400, 'VALIDATION_ERROR'));
      }
    });
  });

  describe('cancelling as the customer', () => {
    let customer: Client;

    beforeEach(async () => {
      customer = await createClient(app, 'CUSTOMER');
    });

    const cancel = (order: Order, by = customer) => by.send('post', `/orders/${order.id}/cancel`);

    it('works while pending, and restores the stock (TC-ORD-03)', async () => {
      const order = await createOrder({ userId: customer.userId });
      const { status, body } = await cancel(order);
      expect(status).toBe(200);
      expect(body.data).toEqual({
        id: order.id,
        orderNumber: order.orderNumber,
        status: 'CANCELLED',
      });
      await expectStock(5, 1);
      expect((await order.reload()).stockRestored).toBe(true);
      expect(await InventoryMovement.findOne()).toMatchObject({
        movementType: 'ORDER_CANCEL_RESTORE',
        adminId: null,
      });
      expect(await OrderStatusHistory.findOne({ order: [['id', 'DESC']] })).toMatchObject({
        toStatus: 'CANCELLED',
        changedBy: customer.userId,
      });
      expect(await AuditLog.count()).toBe(0);
      expect(await notifications(1)).toMatchObject([{ templateType: 'ORDER_CANCELLED' }]);
    });

    it('is refused once confirmed (TC-ORD-04)', async () => {
      const order = await createOrder({ userId: customer.userId, status: 'CONFIRMED' });
      expect(await cancel(order)).toMatchObject(failure(400, 'CANCELLATION_NOT_ALLOWED'));
      await expectStock(3, 0);
    });

    it("hides other people's orders", async () => {
      const guestOrder = await createOrder();
      const theirs = await createOrder({ userId: admin.userId });
      for (const order of [guestOrder, theirs]) {
        expect(await cancel(order)).toMatchObject(failure(404, 'ORDER_NOT_FOUND'));
      }
      expect((await cancel(theirs, admin)).status).toBe(403);
    });

    it('restores the stock once when the admin cancels at the same time', async () => {
      const order = await createOrder({ userId: customer.userId });
      const responses = await Promise.all([cancel(order), setStatus(order, 'CANCELLED')]);
      expect(responses.map(({ status }) => status).sort()).toEqual([200, 400]);
      await expectStock(5, 1);
    });
  });
});

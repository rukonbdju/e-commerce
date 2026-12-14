import { randomUUID } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import {
  DeliveryZone,
  Order,
  OrderAddress,
  OrderItem,
  OrderStatusHistory,
} from '../src/database/models';
import { createClient, type Body, type Client } from './catalog-fixtures';
import { createTestApp, getSequelize, truncateTables } from './test-utils';

const TEXT = expect.any(String) as string;
const SECRETS = /idempotencyKey|adminNote|stockRestored|cashCollected|changedBy|INTERNAL/;

describe('Orders for the customer', () => {
  let app: NestExpressApplication;
  let customer: Client;
  let orderCount: number;
  let ipCount = 0;

  beforeAll(async () => {
    app = await createTestApp();
  });

  beforeEach(async () => {
    await truncateTables(getSequelize(app));
    customer = await createClient(app, 'CUSTOMER');
    orderCount = 0;
  });

  afterAll(() => app?.close());

  async function createOrder(values: Partial<Order['_creationAttributes']> = {}): Promise<Order> {
    orderCount += 1;
    const order = await Order.create({
      orderNumber: `VLR-20261211-${String(orderCount).padStart(4, '0')}`,
      idempotencyKey: randomUUID(),
      subtotal: 3000,
      deliveryCharge: 80,
      totalPayable: 3080,
      adminNote: 'INTERNAL',
      ...values,
    });
    const item = {
      orderId: order.id,
      productNameSnapshot: 'Air Runner',
      skuSnapshot: 'AR-30',
      sizeSnapshot: 'EU 30',
      colorSnapshot: 'Black',
      unitPrice: 1000,
    };
    await OrderItem.bulkCreate([
      { ...item, quantity: 2, lineTotal: 2000 },
      { ...item, sizeSnapshot: 'EU 31', quantity: 1, lineTotal: 1000 },
    ]);
    await OrderAddress.create({
      orderId: order.id,
      recipientName: 'Farhana Rahman',
      phone: '01712345678',
      division: 'Dhaka',
      district: 'Dhaka',
      area: 'Dhanmondi',
      streetAddress: 'House 14',
    });
    await OrderStatusHistory.bulkCreate([
      { orderId: order.id, toStatus: 'PENDING' },
      { orderId: order.id, fromStatus: 'PENDING', toStatus: 'CONFIRMED', note: 'INTERNAL' },
    ]);
    return order;
  }

  const notFound = { status: 404, body: { success: false, error: { code: 'ORDER_NOT_FOUND' } } };

  describe('tracking', () => {
    const newIp = () => `10.9.0.${(ipCount += 1)}`;
    async function track(body: object, ip = newIp()) {
      const response = await request(app.getHttpServer())
        .post('/api/v1/orders/track')
        .set('X-Forwarded-For', ip)
        .send(body);
      return { status: response.status, body: response.body as Body<{ orderNumber: string }> };
    }

    it('needs the matching phone, and says the same about unknown orders (TC-ORD-07)', async () => {
      const { orderNumber } = await createOrder();
      const wrongPhone = await track({ orderNumber, phone: '01812345678' });
      const unknown = await track({ orderNumber: 'VLR-20261211-9999', phone: '01712345678' });
      expect(wrongPhone).toMatchObject(notFound);
      expect(unknown.body.error).toEqual(wrongPhone.body.error);
      expect((await track({ orderNumber, phone: '01712345678' })).status).toBe(200);
    });

    it('shows the progress, courier and items, but nothing private', async () => {
      const zone = await DeliveryZone.create({
        name: 'Inside Dhaka',
        chargeBdt: 80,
        estimatedDays: '1-2 days',
      });
      const { orderNumber } = await createOrder({
        status: 'SHIPPED',
        courierName: 'Steadfast',
        trackingCode: 'SF-1',
        deliveryZoneId: zone.id,
        userId: customer.userId,
        guestEmail: 'farhana@example.com',
        customerNote: 'Ring twice',
      });
      const { body } = await track({ orderNumber, phone: '01712345678' });
      expect(body.data).toEqual({
        orderNumber,
        status: 'SHIPPED',
        paymentMethod: 'COD',
        subtotal: 3000,
        discountAmount: 0,
        deliveryCharge: 80,
        totalPayable: 3080,
        courierName: 'Steadfast',
        trackingCode: 'SF-1',
        createdAt: TEXT,
        estimatedDays: '1-2 days',
        items: [
          expect.objectContaining({ productNameSnapshot: 'Air Runner', quantity: 2 }) as object,
          expect.objectContaining({ sizeSnapshot: 'EU 31', quantity: 1 }) as object,
        ],
        timeline: [
          { status: 'PENDING', createdAt: TEXT },
          { status: 'CONFIRMED', createdAt: TEXT },
        ],
      });
      expect(JSON.stringify(body)).not.toMatch(/Farhana|farhana|House 14|01712345678|Ring twice/);
      expect(JSON.stringify(body)).not.toMatch(SECRETS);
    });

    it('accepts the number and phone however they are typed', async () => {
      const { orderNumber } = await createOrder();
      const typed = { orderNumber: ` ${orderNumber.toLowerCase()} `, phone: '+88 01712-345678' };
      expect((await track(typed)).body.data.orderNumber).toBe(orderNumber);
    });

    it('rejects incomplete requests', async () => {
      expect(await track({ phone: '01712345678' })).toMatchObject({ status: 400 });
      expect(await track({ orderNumber: 'VLR-1', phone: '123' })).toMatchObject({
        status: 400,
        body: { error: { code: 'INVALID_BD_PHONE' } },
      });
    });

    it('allows 15 tries per IP address in 15 minutes', async () => {
      const ip = newIp();
      const body = { orderNumber: 'VLR-1', phone: '01712345678' };
      for (let i = 0; i < 15; i += 1) expect((await track(body, ip)).status).toBe(404);
      expect((await track(body, ip)).status).toBe(429);
    });
  });

  describe('order history', () => {
    it("lists only the customer's own orders, newest first", async () => {
      const userId = customer.userId;
      const other = await createClient(app, 'CUSTOMER');
      const first = await createOrder({ userId });
      await createOrder();
      await createOrder({ userId: other.userId });
      const last = await createOrder({ userId, status: 'CANCELLED' });

      const { status, body } = await customer.send('get', '/orders?limit=1');
      expect(status).toBe(200);
      expect(body.meta).toEqual({ page: 1, limit: 1, total: 2, totalPages: 2 });
      expect(body.data).toEqual([
        {
          id: last.id,
          orderNumber: last.orderNumber,
          status: 'CANCELLED',
          totalPayable: 3080,
          itemsCount: 3,
          createdAt: TEXT,
        },
      ]);
      const page2 = await customer.send('get', '/orders?limit=1&page=2');
      expect(page2.body.data).toMatchObject([{ id: first.id }]);
    });

    it('shows one order in full, without internal notes', async () => {
      const order = await createOrder({ userId: customer.userId, customerNote: 'Ring twice' });
      const { status, body } = await customer.send('get', `/orders/${order.id}`);
      expect(status).toBe(200);
      expect(body.data).toMatchObject({
        id: order.id,
        orderNumber: order.orderNumber,
        totalPayable: 3080,
        customerNote: 'Ring twice',
        address: { recipientName: 'Farhana Rahman', phone: '01712345678', area: 'Dhanmondi' },
        timeline: [{ status: 'PENDING' }, { status: 'CONFIRMED' }],
      });
      expect(body.data.items).toHaveLength(2);
      expect(JSON.stringify(body)).not.toMatch(SECRETS);
    });

    it("answers 404 for guest orders, other people's orders and unknown ones", async () => {
      const other = await createClient(app, 'CUSTOMER');
      const guest = await createOrder();
      const theirs = await createOrder({ userId: other.userId });
      for (const id of [guest.id, theirs.id, 9999]) {
        expect(await customer.send('get', `/orders/${id}`)).toMatchObject(notFound);
      }
    });

    it('is only for customers', async () => {
      const admin = await createClient(app);
      expect((await admin.send('get', '/orders')).status).toBe(403);
      expect((await admin.send('get', '/orders/1')).status).toBe(403);
      await request(app.getHttpServer()).get('/api/v1/orders').expect(401);
      await request(app.getHttpServer()).get('/api/v1/orders/1').expect(401);
    });
  });
});

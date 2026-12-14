import { randomUUID } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import {
  AuditLog,
  BlacklistedPhone,
  Order,
  OrderAddress,
  StoreSetting,
  User,
} from '../src/database/models';
import type { OrderStatus } from '../src/database/models/order.model';
import { createClient, type Client } from './catalog-fixtures';
import { createTestApp, getSequelize, truncateTables } from './test-utils';

describe('Customers and blacklist', () => {
  let app: NestExpressApplication;
  let admin: Client;

  beforeAll(async () => {
    app = await createTestApp();
  });

  beforeEach(async () => {
    await truncateTables(getSequelize(app));
    admin = await createClient(app);
  });

  afterAll(() => app?.close());

  let orderCount = 0;
  async function createOrder(userId: number | null, status: OrderStatus): Promise<Order> {
    orderCount += 1;
    const order = await Order.create({
      orderNumber: `VLR-20261211-${String(orderCount).padStart(4, '0')}`,
      idempotencyKey: randomUUID(),
      userId,
      status,
      subtotal: 1000,
      totalPayable: 1080,
    });
    await OrderAddress.create({
      orderId: order.id,
      recipientName: 'Farhana Rahman',
      phone: '01712345678',
      division: 'Dhaka',
      district: 'Dhaka',
      area: 'Dhanmondi',
      streetAddress: 'House 14',
    });
    return order;
  }

  const createCustomer = (fullName: string, phone: string) =>
    User.create({
      fullName,
      phone,
      email: `${fullName.toLowerCase()}@example.com`,
      passwordHash: 'SECRET-HASH',
    });

  describe('customers', () => {
    it('lists customers only, newest first, with how their orders went', async () => {
      const farhana = await createCustomer('Farhana', '01712345678');
      const rahim = await createCustomer('Rahim', '01812345678');
      await createOrder(farhana.id, 'DELIVERED');
      await createOrder(farhana.id, 'DELIVERED');
      await createOrder(farhana.id, 'FAILED_DELIVERY');
      await createOrder(farhana.id, 'PENDING');
      await createOrder(null, 'DELIVERED');
      await BlacklistedPhone.create({
        phone: '01712345678',
        reason: 'Fake',
        createdBy: admin.userId,
      });

      const { status, body } = await admin.send('get', '/admin/customers');
      expect(status).toBe(200);
      expect(body.meta).toMatchObject({ total: 2 });
      expect(body.data).toEqual([
        expect.objectContaining({
          id: rahim.id,
          ordersCount: 0,
          deliveredCount: 0,
          failedCount: 0,
          isBlacklisted: false,
        }),
        {
          id: farhana.id,
          fullName: 'Farhana',
          email: 'farhana@example.com',
          phone: '01712345678',
          isActive: true,
          createdAt: expect.any(String) as string,
          ordersCount: 4,
          deliveredCount: 2,
          failedCount: 1,
          isBlacklisted: true,
        },
      ]);
    });

    it('finds customers by name, email or phone', async () => {
      await createCustomer('Farhana', '01712345678');
      await createCustomer('Rahim', '01812345678');
      const find = async (q: string) =>
        (
          await admin.send<{ fullName: string }[]>(
            'get',
            `/admin/customers?q=${encodeURIComponent(q)}`,
          )
        ).body.data.map(({ fullName }) => fullName);
      expect(await find('farh')).toEqual(['Farhana']);
      expect(await find('rahim@')).toEqual(['Rahim']);
      expect(await find('+88 01812-34')).toEqual(['Rahim']);
      expect(await find('%')).toEqual([]);
    });

    it('shows one customer with their orders, newest first', async () => {
      const { id } = await createCustomer('Farhana', '01712345678');
      const first = await createOrder(id, 'DELIVERED');
      const last = await createOrder(id, 'PENDING');
      await createOrder(null, 'PENDING');
      const { status, body } = await admin.send('get', `/admin/customers/${id}`);
      expect(status).toBe(200);
      expect(body.data).toMatchObject({
        id,
        fullName: 'Farhana',
        ordersCount: 2,
        deliveredCount: 1,
        isBlacklisted: false,
        orders: [
          { id: last.id, orderNumber: last.orderNumber, status: 'PENDING', totalPayable: 1080 },
          { id: first.id },
        ],
      });
      expect(JSON.stringify(body)).not.toMatch(/SECRET|idempotencyKey/);
    });

    it('answers 404 for admins and unknown IDs', async () => {
      for (const id of [admin.userId, 9999]) {
        expect((await admin.send('get', `/admin/customers/${id}`)).status).toBe(404);
      }
    });
  });

  describe('blacklist', () => {
    const block = (phone: string, reason = 'Refused three parcels') =>
      admin.send<{ id: number }>('post', '/admin/blacklist', { phone, reason });

    it('adds a phone however it is typed, and records who did it', async () => {
      const { status, body } = await block('+88 01900-000000');
      expect(status).toBe(201);
      expect(body.data).toMatchObject({ phone: '01900000000', reason: 'Refused three parcels' });
      const { id } = body.data;
      expect(await AuditLog.findOne()).toMatchObject({
        action: 'PHONE_BLACKLIST',
        entityType: 'blacklisted_phone',
        entityId: id,
        adminId: admin.userId,
      });
      const list = await admin.send('get', '/admin/blacklist?q=0190');
      expect(list.body.data).toMatchObject([{ id, phone: '01900000000' }]);
      expect((await admin.send('get', '/admin/blacklist?q=017')).body.data).toEqual([]);
    });

    it('removes a phone and records it', async () => {
      const { id } = (await block('01900000000')).body.data;
      expect((await admin.send('delete', `/admin/blacklist/${id}`)).status).toBe(200);
      expect(await BlacklistedPhone.count()).toBe(0);
      expect(await AuditLog.count({ where: { action: 'PHONE_UNBLACKLIST' } })).toBe(1);
      expect((await admin.send('delete', `/admin/blacklist/${id}`)).status).toBe(404);
    });

    it('rejects a phone twice, a bad phone and a missing reason', async () => {
      await block('01900000000');
      expect(await block('01900000000')).toMatchObject({
        status: 409,
        body: { error: { code: 'PHONE_ALREADY_BLACKLISTED' } },
      });
      expect((await block('12345')).status).toBe(400);
      expect((await block('01900000001', ' ')).status).toBe(400);
      expect(await AuditLog.count()).toBe(1);
    });

    it('shows on the order of that phone', async () => {
      await StoreSetting.create({ supportEmail: 'a@example.com', supportPhone: '01700000000' });
      const { id } = await createOrder(null, 'PENDING');
      const entry = async () =>
        (await admin.send('get', `/admin/orders/${id}`)).body.data.blacklistedPhone;
      expect(await entry()).toBeNull();
      const blocked = await block('01712345678');
      expect(await entry()).toEqual({
        id: blocked.body.data.id,
        reason: 'Refused three parcels',
      });
    });
  });

  it('is only for the admin', async () => {
    const customer = await createClient(app, 'CUSTOMER');
    for (const path of ['customers', 'customers/1', 'blacklist']) {
      expect((await customer.send('get', `/admin/${path}`)).status).toBe(403);
    }
  });
});

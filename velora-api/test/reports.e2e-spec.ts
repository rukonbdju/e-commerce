import { randomUUID } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { Order, OrderAddress, OrderItem, type Product } from '../src/database/models';
import type { OrderStatus } from '../src/database/models/order.model';
import {
  createClient,
  createProduct,
  createTaxonomy,
  createVariant,
  type Client,
  type Taxonomy,
} from './catalog-fixtures';
import { createTestApp, getSequelize, truncateTables } from './test-utils';

const RANGE = '?from=2026-12-01&to=2026-12-10';
const DAY_MS = 24 * 60 * 60 * 1000;

const ADDRESS = {
  recipientName: 'Farhana Rahman',
  phone: '01712345678',
  division: 'Dhaka',
  district: 'Dhaka',
  area: 'Dhanmondi',
  streetAddress: 'House 14',
};

interface OrderOptions {
  createdAt?: string | Date;
  product?: Product;
  quantity?: number;
  recipientName?: string;
  discountAmount?: number;
  /** The cash collected, if any. */
  cash?: number;
  cashAt?: Date;
}

describe('Reports', () => {
  let app: NestExpressApplication;
  let admin: Client;
  let taxonomy: Taxonomy;
  let sneaker: Product;
  let shirt: Product;

  beforeAll(async () => {
    app = await createTestApp();
  });

  beforeEach(async () => {
    await truncateTables(getSequelize(app));
    admin = await createClient(app);
    taxonomy = await createTaxonomy();
    sneaker = await createProduct(taxonomy, { name: 'Air Runner' });
    shirt = await createProduct(taxonomy, {
      name: 'Linen Shirt',
      slug: 'linen-shirt',
      categoryId: taxonomy.clothing.id,
    });
  });

  afterAll(() => app?.close());

  let orderCount = 0;

  /** An order of `subtotal` plus 80 for delivery, all for one product. */
  async function createOrder(
    status: OrderStatus,
    subtotal: number,
    {
      createdAt = '2026-12-05T06:00:00Z',
      product = sneaker,
      quantity = 1,
      recipientName = ADDRESS.recipientName,
      discountAmount = 0,
      cash,
      cashAt = new Date('2026-12-07T06:00:00Z'),
    }: OrderOptions = {},
  ): Promise<void> {
    orderCount += 1;
    const order = await Order.create({
      orderNumber: `VLR-20261205-${String(orderCount).padStart(4, '0')}`,
      idempotencyKey: randomUUID(),
      status,
      subtotal,
      discountAmount,
      deliveryCharge: 80,
      totalPayable: subtotal - discountAmount + 80,
      createdAt: new Date(createdAt),
      ...(cash !== undefined && {
        isCashCollected: true,
        cashCollectedAmount: cash,
        cashCollectedAt: cashAt,
      }),
    });
    await OrderItem.create({
      orderId: order.id,
      productId: product.id,
      productNameSnapshot: product.name,
      skuSnapshot: 'SKU',
      sizeSnapshot: 'EU 30',
      colorSnapshot: 'Black',
      unitPrice: subtotal / quantity,
      quantity,
      lineTotal: subtotal,
    });
    await OrderAddress.create({ ...ADDRESS, orderId: order.id, recipientName });
  }

  /** One order of every status, and one more delivered, without its cash. */
  async function createEveryStatus() {
    await createOrder('PENDING', 1000);
    await createOrder('CONFIRMED', 1000);
    await createOrder('PROCESSING', 1000);
    await createOrder('SHIPPED', 2000);
    await createOrder('DELIVERED', 3000.5, { cash: 3000, discountAmount: 100 });
    await createOrder('DELIVERED', 500);
    await createOrder('CANCELLED', 4000);
    await createOrder('FAILED_DELIVERY', 5000);
    await createOrder('RETURNED', 6000, { cash: 6080 });
  }

  async function report(range = RANGE) {
    const { status, body } = await admin.send('get', `/admin/reports/sales${range}`);
    expect(status).toBe(200);
    return body.data;
  }

  const exportCsv = () =>
    request(app.getHttpServer())
      .get(`/api/v1/admin/reports/export${RANGE}`)
      .set('Authorization', `Bearer ${admin.token}`);

  /** The cells of each line. Only for text without quoted commas. */
  const cells = (text: string) =>
    text
      .trimEnd()
      .split('\r\n')
      .map((line) => line.split(','));

  it('is only for the admin', async () => {
    const customer = await createClient(app, 'CUSTOMER');
    for (const path of ['dashboard/overview', 'reports/sales', 'reports/export']) {
      expect((await customer.send('get', `/admin/${path}`)).status).toBe(403);
      const guest = await request(app.getHttpServer()).get(`/api/v1/admin/${path}`);
      expect(guest.status).toBe(401);
    }
  });

  describe('GET /admin/reports/sales', () => {
    it('sums revenue and cash by status', async () => {
      await createEveryStatus();
      expect(await report()).toMatchObject({
        ordersCount: 9,
        statusCounts: {
          PENDING: 1,
          CONFIRMED: 1,
          PROCESSING: 1,
          SHIPPED: 1,
          DELIVERED: 2,
          CANCELLED: 1,
          FAILED_DELIVERY: 1,
          RETURNED: 1,
        },
        grossRevenue: 24_120.5,
        netRevenue: 8880.5,
        deliveryCharges: 480,
        cashCollected: 3000,
        cashOnReturned: 6080,
        cashReceivable: 2660,
      });
    });

    it('is all zeros without orders', async () => {
      expect(await report()).toMatchObject({
        ordersCount: 0,
        statusCounts: { PENDING: 0, RETURNED: 0 },
        grossRevenue: 0,
        netRevenue: 0,
        deliveryCharges: 0,
        cashCollected: 0,
        cashOnReturned: 0,
        cashReceivable: 0,
        topProducts: [],
        topCategories: [],
      });
    });

    it('takes whole days in Dhaka by when the order was placed', async () => {
      await createOrder('PENDING', 1, { createdAt: '2026-11-30T17:59:59Z' });
      await createOrder('PENDING', 10, { createdAt: '2026-11-30T18:00:00Z' });
      await createOrder('PENDING', 100, { createdAt: '2026-12-10T17:59:59Z' });
      await createOrder('PENDING', 1000, { createdAt: '2026-12-10T18:00:00Z' });
      expect(await report()).toMatchObject({ ordersCount: 2, grossRevenue: 270 });
      expect(await report('')).toMatchObject({ ordersCount: 4 });
      expect(await report('?from=2026-12-01')).toMatchObject({ ordersCount: 3 });
    });

    it('rejects days that do not exist', async () => {
      const { status } = await admin.send('get', '/admin/reports/sales?from=2026-02-30');
      expect(status).toBe(400);
    });

    it('ranks products and categories by the sales that still count', async () => {
      await createOrder('DELIVERED', 3000, { quantity: 2 });
      await createOrder('PENDING', 1000);
      await createOrder('SHIPPED', 5000, { product: shirt, quantity: 3 });
      await createOrder('CANCELLED', 9000);
      await shirt.destroy(); // it was still sold
      const { topProducts, topCategories } = await report();
      expect(topProducts).toEqual([
        { productId: shirt.id, name: 'Linen Shirt', quantity: 3, sales: 5000 },
        { productId: sneaker.id, name: 'Air Runner', quantity: 3, sales: 4000 },
      ]);
      const { clothing, sneakers } = taxonomy;
      expect(topCategories).toEqual([
        { categoryId: clothing.id, name: 'Clothing', parentName: null, quantity: 3, sales: 5000 },
        {
          categoryId: sneakers.id,
          name: 'Sneakers',
          parentName: 'Footwear',
          quantity: 3,
          sales: 4000,
        },
      ]);
    });

    it('lists at most 10 products', async () => {
      for (let index = 0; index < 11; index += 1) {
        const product = await createProduct(taxonomy, { slug: `product-${index}` });
        await createOrder('PENDING', 100 + index, { product });
      }
      const topProducts = (await report()).topProducts as { sales: number }[];
      expect(topProducts).toHaveLength(10);
      expect(topProducts[0]!.sales).toBe(110);
    });
  });

  describe('GET /admin/reports/export', () => {
    it('sends a UTF-8 file whose columns add up to the report', async () => {
      await createEveryStatus();
      await createOrder('PENDING', 7, { createdAt: '2026-12-20T06:00:00Z' });
      const { status, headers, text } = await exportCsv();
      expect(status).toBe(200);
      expect(headers).toMatchObject({
        'content-type': 'text/csv; charset=utf-8',
        'content-disposition': 'attachment; filename="orders_2026-12-01_2026-12-10.csv"',
        'cache-control': 'no-store',
      });
      expect(text.startsWith('﻿')).toBe(true);

      const [head, ...orders] = cells(text.slice(1));
      const { ordersCount, ...data } = await report();
      expect(orders).toHaveLength(ordersCount as number);
      const sum = (name: string) => {
        const column = head!.indexOf(name);
        expect(column).toBeGreaterThan(-1);
        return orders.reduce((total, row) => total + Number(row[column]), 0);
      };
      expect(data).toMatchObject({
        grossRevenue: sum('Total payable'),
        netRevenue: sum('Net revenue'),
        cashCollected: sum('COD collected'),
        cashOnReturned: sum('Collected on returned'),
        cashReceivable: sum('COD receivable'),
      });
    });

    it('shows Dhaka times, and never runs what a customer typed', async () => {
      await createOrder('DELIVERED', 100, {
        createdAt: '2026-12-05T19:30:00Z',
        cash: 180,
        recipientName: '=HYPERLINK("x")',
      });
      const { text } = await exportCsv();
      expect(text).toContain('2026-12-06 01:30');
      expect(text).toContain('2026-12-07 12:00');
      expect(text).toContain(`"'=HYPERLINK(""x"")"`);
    });

    it('has only the header without orders', async () => {
      expect(cells((await exportCsv()).text)).toHaveLength(1);
    });

    it('includes every order of a long list once', async () => {
      await Order.bulkCreate(
        Array.from({ length: 1001 }, (_, index) => ({
          orderNumber: `LONG-${index}`,
          idempotencyKey: randomUUID(),
          subtotal: 1,
          totalPayable: 1,
          createdAt: new Date('2026-12-05T06:00:00Z'),
        })),
      );
      const [, ...orders] = cells((await exportCsv()).text);
      expect(orders).toHaveLength(1001);
      expect(new Set(orders.map(([orderNumber]) => orderNumber)).size).toBe(1001);
    });
  });

  describe('GET /admin/dashboard/overview', () => {
    const overview = async () => (await admin.send('get', '/admin/dashboard/overview')).body.data;

    it('is all zeros without orders', async () => {
      const data = await overview();
      expect(data).toMatchObject({
        todayOrders: 0,
        pendingOrders: 0,
        cashCollectedToday: 0,
        cashReceivable: 0,
        productsCount: 2,
        lowStockVariants: 0,
      });
      expect(data.days).toHaveLength(7);
    });

    it('counts today, what is waiting, and the last 7 days', async () => {
      const now = new Date();
      const daysAgo = (days: number) => new Date(now.getTime() - days * DAY_MS);
      const old = daysAgo(30);
      await createOrder('PENDING', 1000, { createdAt: now });
      await createOrder('CANCELLED', 1000, { createdAt: now });
      await createOrder('PENDING', 1000, { createdAt: daysAgo(6) });
      await createOrder('PENDING', 1000, { createdAt: daysAgo(7) });
      await createOrder('SHIPPED', 2000, { createdAt: old });
      await createOrder('DELIVERED', 900, { createdAt: old, cash: 980, cashAt: now });
      await createOrder('DELIVERED', 900, { createdAt: old, cash: 5, cashAt: daysAgo(1) });
      await createOrder('RETURNED', 900, { createdAt: old, cash: 7, cashAt: now });
      const data = await overview();
      expect(data).toMatchObject({
        todayOrders: 2,
        pendingOrders: 3,
        cashCollectedToday: 980,
        cashReceivable: 2080,
      });
      const days = data.days as { day: string; orders: number }[];
      expect(days.map(({ orders }) => orders)).toEqual([1, 0, 0, 0, 0, 0, 2]);
      const dhaka = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka' });
      expect(days[0]!.day).toBe(dhaka.format(daysAgo(6)));
      expect(days[6]!.day).toBe(dhaka.format(now));
    });

    it('counts cash from midnight in Dhaka', async () => {
      const dhaka = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka' });
      const midnight = new Date(`${dhaka.format(new Date())}T00:00:00+06:00`);
      await createOrder('DELIVERED', 900, { cash: 980, cashAt: midnight });
      await createOrder('DELIVERED', 900, { cash: 5, cashAt: new Date(midnight.getTime() - 1000) });
      expect(await overview()).toMatchObject({ cashCollectedToday: 980 });
    });

    it('counts the same low-stock variants as the inventory page', async () => {
      const variant = (sku: string, product: Product, sizeId: number, stockQuantity: number) =>
        createVariant(taxonomy, {
          productId: product.id,
          sku,
          sizeId,
          stockQuantity,
          lowStockThreshold: 5,
        });
      await variant('A', sneaker, taxonomy.eu30.id, 5);
      await variant('B', sneaker, taxonomy.eu31.id, 6);
      await variant('C', shirt, taxonomy.eu30.id, 0);
      await shirt.destroy();
      const { body } = await admin.send('get', '/admin/inventory?lowStockOnly=true');
      expect(body.meta!.total).toBe(1);
      expect(await overview()).toMatchObject({ lowStockVariants: 1, productsCount: 1 });
    });
  });
});

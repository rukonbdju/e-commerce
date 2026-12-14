import { randomUUID } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { AuditLog, Order, OrderItem, Product, Review, User } from '../src/database/models';
import type { OrderStatus } from '../src/database/models/order.model';
import {
  createClient,
  createProduct,
  createTaxonomy,
  createVariant,
  type Body,
  type Client,
} from './catalog-fixtures';
import { createTestApp, getSequelize, truncateTables } from './test-utils';

const REVIEW = { rating: 5, title: 'Great', comment: 'Fits my son very well.' };

describe('Reviews', () => {
  const sendTags = jest.fn<Promise<void>, [string[]]>();
  let app: NestExpressApplication;
  let admin: Client;
  let customer: Client;
  let product: Product;

  beforeAll(async () => {
    app = await createTestApp({ sendTags });
  });

  beforeEach(async () => {
    sendTags.mockReset().mockResolvedValue();
    await truncateTables(getSequelize(app));
    admin = await createClient(app);
    customer = await createClient(app, 'CUSTOMER');
    const taxonomy = await createTaxonomy();
    product = await createProduct(taxonomy, { slug: 'sneaker' });
    await createVariant(taxonomy, { productId: product.id, sku: 'SN' });
  });

  afterAll(() => app?.close());

  let orderCount = 0;
  async function buy(client: Client, status: OrderStatus = 'DELIVERED'): Promise<Order> {
    orderCount += 1;
    const order = await Order.create({
      orderNumber: `VLR-20261211-${String(orderCount).padStart(4, '0')}`,
      idempotencyKey: randomUUID(),
      userId: client.userId,
      status,
      subtotal: 1000,
      totalPayable: 1000,
    });
    await OrderItem.create({
      orderId: order.id,
      productId: product.id,
      productNameSnapshot: 'Sneaker',
      skuSnapshot: 'SN',
      sizeSnapshot: 'EU 30',
      colorSnapshot: 'Black',
      unitPrice: 1000,
      quantity: 1,
      lineTotal: 1000,
    });
    return order;
  }

  const path = () => `/products/${product.id}/reviews`;
  const review = (client: Client, body: object = REVIEW) => client.send('post', path(), body);
  async function reviewBy(rating: number): Promise<Review> {
    const client = await createClient(app, 'CUSTOMER');
    const order = await buy(client);
    return Review.create({
      productId: product.id,
      userId: client.userId,
      orderId: order.id,
      rating,
      comment: 'Good',
    });
  }
  const moderate = (id: number, status: string) =>
    admin.send('patch', `/admin/reviews/${id}`, { status });
  const ratings = async () => {
    const { averageRating, reviewCount } = await product.reload();
    return { averageRating, reviewCount };
  };
  async function listPublic(query = '') {
    const res = await request(app.getHttpServer()).get(`/api/v1${path()}${query}`);
    return res.body as Body<Record<string, unknown>[]>;
  }

  describe('writing', () => {
    it('takes a review from a verified buyer, and keeps it hidden until approved', async () => {
      const order = await buy(customer);
      expect(await review(customer)).toMatchObject({
        status: 201,
        body: { data: { ...REVIEW, status: 'PENDING' } },
      });
      expect(await Review.findOne()).toMatchObject({ orderId: order.id, userId: customer.userId });
      expect((await listPublic()).data).toEqual([]);
      expect(await ratings()).toEqual({ averageRating: 0, reviewCount: 0 });
    });

    it.each(['PENDING', 'SHIPPED', 'CANCELLED', 'RETURNED'] as const)(
      'refuses a buyer whose only order is %s',
      async (status) => {
        await buy(customer, status);
        expect(await review(customer)).toMatchObject({
          status: 403,
          body: { error: { code: 'NOT_VERIFIED_BUYER' } },
        });
      },
    );

    it("refuses someone else's purchase", async () => {
      await buy(await createClient(app, 'CUSTOMER'));
      expect((await review(customer)).status).toBe(403);
    });

    it('takes one review per customer and product', async () => {
      await buy(customer);
      const both = await Promise.all([review(customer), review(customer)]);
      const answers = [...both, await review(customer)];
      expect(answers.map(({ status }) => status).sort()).toEqual([201, 409, 409]);
      expect(answers[2]).toMatchObject({ body: { error: { code: 'ALREADY_REVIEWED' } } });
      expect(await Review.count()).toBe(1);
    });

    it('strips HTML but keeps ordinary text', async () => {
      await buy(customer);
      await review(customer, {
        rating: 4,
        title: '<b>Nice</b> & warm',
        comment: 'I <3 it <script>alert(1)</script><img src=x onerror=alert(1)>',
      });
      expect(await Review.findOne()).toMatchObject({
        title: 'Nice & warm',
        comment: 'I <3 it alert(1)',
      });
    });

    it('rejects invalid input', async () => {
      await buy(customer);
      const invalid = [
        { ...REVIEW, rating: 0 },
        { ...REVIEW, rating: 6 },
        { ...REVIEW, rating: 4.5 },
        { ...REVIEW, title: 'x'.repeat(121) },
        { ...REVIEW, comment: ' ' },
        { ...REVIEW, comment: '<p></p>' },
        { ...REVIEW, comment: 'x'.repeat(2001) },
        { rating: 5 },
      ];
      for (const body of invalid) expect((await review(customer, body)).status).toBe(400);
      expect((await review(customer, { rating: 5, comment: 'No title' })).status).toBe(201);
    });

    it('answers 404 for a product that is not published', async () => {
      await buy(customer);
      await product.update({ status: 'DRAFT' });
      expect((await review(customer)).status).toBe(404);
      expect((await customer.send('get', path())).status).toBe(404);
    });

    it('is only for customers', async () => {
      expect((await review(admin)).status).toBe(403);
      await request(app.getHttpServer()).post(`/api/v1${path()}`).send(REVIEW).expect(401);
    });

    it('tells a customer whether they can review', async () => {
      const mine = async () => (await customer.send('get', `${path()}/mine`)).body.data;
      expect(await mine()).toEqual({ canReview: false, review: null });
      await buy(customer);
      expect(await mine()).toEqual({ canReview: true, review: null });
      await review(customer);
      expect(await mine()).toMatchObject({ canReview: false, review: { status: 'PENDING' } });
    });
  });

  it('shows approved reviews, newest first, with a shortened name and nothing private', async () => {
    const first = await reviewBy(4);
    const second = await reviewBy(5);
    await reviewBy(1);
    await User.update({ fullName: 'Farhana Akter Rahman' }, { where: { id: second.userId } });
    await User.update({ fullName: 'Rahim' }, { where: { id: first.userId } });
    await moderate(first.id, 'APPROVED');
    await moderate(second.id, 'APPROVED');

    const { data, meta } = await listPublic('?limit=1');
    expect(meta).toMatchObject({ total: 2, totalPages: 2 });
    expect(data).toEqual([
      {
        id: second.id,
        rating: 5,
        title: null,
        comment: 'Good',
        authorName: 'Farhana R.',
        createdAt: expect.any(String) as string,
      },
    ]);
    expect((await listPublic('?limit=1&page=2')).data).toMatchObject([{ authorName: 'Rahim' }]);
  });

  describe('moderation', () => {
    it('recalculates the rating whenever the approved reviews change', async () => {
      const [a, b, c] = [await reviewBy(5), await reviewBy(4), await reviewBy(4)];
      const { updatedAt } = await product.reload();
      expect(await moderate(a.id, 'APPROVED')).toMatchObject({
        status: 200,
        body: { data: { id: a.id, status: 'APPROVED' } },
      });
      expect(await ratings()).toEqual({ averageRating: 5, reviewCount: 1 });
      await moderate(b.id, 'APPROVED');
      await moderate(c.id, 'APPROVED');
      expect(await ratings()).toEqual({ averageRating: 4.33, reviewCount: 3 });
      await moderate(a.id, 'REJECTED');
      expect(await ratings()).toEqual({ averageRating: 4, reviewCount: 2 });
      await admin.send('delete', `/admin/reviews/${b.id}`);
      await admin.send('delete', `/admin/reviews/${c.id}`);
      expect(await ratings()).toEqual({ averageRating: 0, reviewCount: 0 });
      expect((await product.reload()).updatedAt).toEqual(updatedAt);
    });

    it('counts every approval when several arrive at once', async () => {
      const reviews = [await reviewBy(5), await reviewBy(3), await reviewBy(1), await reviewBy(3)];
      const answers = await Promise.all(reviews.map(({ id }) => moderate(id, 'APPROVED')));
      expect(answers.map(({ status }) => status)).toEqual([200, 200, 200, 200]);
      expect(await ratings()).toEqual({ averageRating: 3, reviewCount: 4 });
    });

    it('refreshes the product page and records who did it', async () => {
      const { id } = await reviewBy(5);
      await moderate(id, 'APPROVED');
      expect(sendTags).toHaveBeenCalledWith(expect.arrayContaining(['product:sneaker']));
      await admin.send('delete', `/admin/reviews/${id}`);
      expect(sendTags).toHaveBeenCalledTimes(2);
      const logs = await AuditLog.findAll({ order: ['id'] });
      expect(logs).toMatchObject([
        { action: 'REVIEW_APPROVED', entityType: 'review', entityId: id, adminId: admin.userId },
        { action: 'REVIEW_DELETE', entityId: id },
      ]);
    });

    it('lists reviews by status with the product, customer and order', async () => {
      const pending = await reviewBy(2);
      const approved = await reviewBy(5);
      await moderate(approved.id, 'APPROVED');
      const all = await admin.send<{ id: number }[]>('get', '/admin/reviews');
      expect(all.body.data.map(({ id }) => id)).toEqual([approved.id, pending.id]);
      const { body } = await admin.send('get', '/admin/reviews?status=PENDING');
      expect(body.meta).toMatchObject({ total: 1 });
      expect(body.data).toMatchObject([
        {
          id: pending.id,
          rating: 2,
          status: 'PENDING',
          product: { id: product.id, slug: 'sneaker' },
          user: { id: pending.userId, fullName: 'Store Owner' },
          order: { id: pending.orderId, orderNumber: expect.any(String) as string },
        },
      ]);
      expect(JSON.stringify(body)).not.toMatch(/passwordHash|idempotencyKey/);
    });

    it('rejects other statuses, unknown reviews and customers', async () => {
      const { id } = await reviewBy(5);
      expect((await moderate(id, 'PENDING')).status).toBe(400);
      expect(await moderate(9999, 'APPROVED')).toMatchObject({
        status: 404,
        body: { error: { code: 'REVIEW_NOT_FOUND' } },
      });
      expect((await customer.send('get', '/admin/reviews')).status).toBe(403);
    });
  });
});

import { randomUUID } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { DeliveryZone, Notification, Order, Product, StoreSetting } from '../src/database/models';
import type { MailMessage } from '../src/modules/mail/mail.service';
import {
  createClient,
  createProduct,
  createTaxonomy,
  createVariant,
  type Client,
} from './catalog-fixtures';
import { createTestApp, getSequelize, truncateTables } from './test-utils';

interface RouteLayer {
  route?: { path: string; methods: Record<string, boolean> };
}

const SQL_PAYLOADS = [
  "' OR '1'='1",
  "'; DROP TABLE products; -- ",
  '" UNION SELECT password_hash FROM users -- ',
  "1) OR SLEEP(5)='",
  '\\',
  '%',
  '+-><()~*"@',
];

describe('Security', () => {
  const sendMail = jest.fn<Promise<unknown>, [MailMessage]>();
  let app: NestExpressApplication;
  let admin: Client;
  let customer: Client;
  let variantId: number;
  let ip = 0;

  beforeAll(async () => {
    app = await createTestApp({ sendMail });
    await truncateTables(getSequelize(app));
    const taxonomy = await createTaxonomy();
    const product = await createProduct(taxonomy);
    const variant = await createVariant(taxonomy, {
      productId: product.id,
      sku: 'AR-30',
      stockQuantity: 5,
    });
    variantId = variant.id;
    await StoreSetting.create({ supportEmail: 'help@example.com', supportPhone: '01712345678' });
    await DeliveryZone.create({ name: 'Everywhere', chargeBdt: 140, isDefaultOutside: true });
    admin = await createClient(app);
    customer = await createClient(app, 'CUSTOMER');
  });
  beforeEach(() => {
    ip += 1;
    sendMail.mockReset().mockResolvedValue({});
  });
  afterAll(() => app?.close());

  const server = () => request(app.getHttpServer());
  const visitor = () => `10.20.${Math.floor(ip / 250)}.${(ip % 250) + 1}`;

  describe('headers', () => {
    it.each(['/api/v1/categories', '/api/v1/nowhere'])('are set on %s', async (path) => {
      const { headers } = await server().get(path).set('X-Forwarded-For', visitor());
      expect(headers).toMatchObject({
        'strict-transport-security': 'max-age=31536000; includeSubDomains',
        'x-content-type-options': 'nosniff',
        'x-frame-options': 'DENY',
        'referrer-policy': 'strict-origin-when-cross-origin',
        'content-security-policy': "default-src 'none';frame-ancestors 'none'",
      });
      expect(headers).not.toHaveProperty('x-powered-by');
    });
  });

  describe('SQL injection', () => {
    it.each(SQL_PAYLOADS)('treats %j as ordinary text in the public search', async (payload) => {
      const get = (path: string, query: object) =>
        server().get(`/api/v1${path}`).set('X-Forwarded-For', visitor()).query(query);

      const found = await get('/products', { q: payload }).expect(200);
      expect(found.body).toMatchObject({ data: [] });
      await get('/products/filters', { q: payload }).expect(200);
      for (const key of ['category', 'ageGroup', 'size', 'color', 'brand']) {
        const response = await get('/products', { [key]: payload });
        const { data = [] } = response.body as { data?: unknown[] };
        // Either rejected, or nothing has that name.
        expect([200, 400]).toContain(response.status);
        expect([key, data]).toEqual([key, []]);
      }
      for (const key of ['sort', 'minPrice', 'maxPrice', 'page', 'limit']) {
        await get('/products', { [key]: payload }).expect(400);
      }
      await get(`/products/${encodeURIComponent(payload)}`, {}).expect(404);
      expect(await Product.count()).toBe(1);
    });

    it.each(SQL_PAYLOADS)('treats %j as ordinary text in the admin searches', async (payload) => {
      const search = encodeURIComponent(payload);
      for (const list of ['products', 'orders', 'customers', 'inventory']) {
        const { status, body } = await admin.send('get', `/admin/${list}?q=${search}`);
        expect([list, status, body.data]).toEqual([list, 200, []]);
      }
    });
  });

  describe('HTML in text from visitors', () => {
    const html = 'Call <b>first</b><script>alert(1)</script><img src=x onerror=alert(1)>';

    it('is removed from contact messages', async () => {
      await server()
        .post('/api/v1/contact')
        .set('X-Forwarded-For', visitor())
        .send({ name: '<i>Farhana</i>', email: 'farhana@example.com', message: html })
        .expect(201);
      const mail = sendMail.mock.calls[0]![0];
      expect(mail.subject).toBe('Contact form: Farhana');
      expect(mail.text).toContain('Call firstalert(1)');
      expect(mail.text).not.toContain('<');
    });

    it('is removed from order notes', async () => {
      const cart = await server()
        .post('/api/v1/cart/items')
        .set('X-Forwarded-For', visitor())
        .send({ variantId, quantity: 1 })
        .expect(201);
      const { cartToken } = (cart.body as { data: { cartToken: string } }).data;
      await server()
        .post('/api/v1/orders')
        .set({
          'X-Forwarded-For': visitor(),
          'X-Cart-Token': cartToken,
          'Idempotency-Key': randomUUID(),
        })
        .send({
          recipientName: 'Farhana Rahman',
          phone: '01712345678',
          division: 'Dhaka',
          district: 'Dhaka',
          area: 'Dhanmondi',
          streetAddress: 'House 14',
          customerNote: html,
        })
        .expect(201);
      expect((await Order.findOne())?.customerNote).toBe('Call firstalert(1)');
      // The alert is recorded after the response.
      for (let wait = 0; wait < 100 && sendMail.mock.calls.length === 0; wait += 1) {
        await new Promise((resolve) => setTimeout(resolve, 20));
      }
      expect(await Notification.count()).toBeGreaterThan(0);
    });
  });

  it('every admin route refuses guests and customers (TC-ADM-02, TC-ADM-03)', async () => {
    const { router } = app.getHttpAdapter().getInstance() as unknown as {
      router: { stack: RouteLayer[] };
    };
    const routes = router.stack.flatMap(({ route }) =>
      route?.path.startsWith('/api/v1/admin/')
        ? Object.keys(route.methods).map((method) => ({
            method: method as 'get',
            path: route.path.replace(/:\w+/g, '1'),
          }))
        : [],
    );
    expect(routes.length).toBeGreaterThan(40);

    const answers = async (headers: Record<string, string>) => {
      const result: string[] = [];
      for (const [index, { method, path }] of routes.entries()) {
        const agent = server();
        const { status } = await agent[method](path).set({
          'X-Forwarded-For': `10.21.${headers.Authorization ? 1 : 0}.${index + 1}`,
          ...headers,
        });
        result.push(`${status} ${method} ${path}`);
      }
      return result;
    };
    const allWith = (status: number) =>
      routes.map(({ method, path }) => `${status} ${method} ${path}`);
    expect(await answers({})).toEqual(allWith(401));
    expect(await answers({ Authorization: `Bearer ${customer.token}` })).toEqual(allWith(403));
  });

  it.each([
    ['login', 5, { email: 'nobody@example.com', password: 'Password123' }],
    ['forgot-password', 3, { email: 'nobody@example.com' }],
  ])('limits %s to %i tries in 15 minutes', async (path, limit, body) => {
    const statuses: number[] = [];
    for (let tries = 0; tries <= limit; tries += 1) {
      const { status } = await server()
        .post(`/api/v1/auth/${path}`)
        .set('X-Forwarded-For', visitor())
        .send(body);
      statuses.push(status);
    }
    expect(statuses.indexOf(429)).toBe(limit);
  });
});

// Load test (doc 08 §3.6): 50 shoppers browse and order for 5 minutes. It needs k6 and a
// freshly started test API, whose database is wiped:
//   cd velora-api && npm run build && node test/start-e2e.js
//   k6 run load/shop.js
import { check, fail, sleep } from 'k6';
import exec from 'k6/execution';
import http from 'k6/http';
import { Rate } from 'k6/metrics';

const API = __ENV.API_URL || 'http://localhost:3101/api/v1';
const PRODUCTS = 200;
const serverErrors = new Rate('server_errors');

export const options = {
  vus: Number(__ENV.VUS || 50),
  duration: __ENV.DURATION || '5m',
  setupTimeout: '3m',
  thresholds: {
    'http_req_duration{name:list}': ['p(95)<300'],
    'http_req_duration{name:detail}': ['p(95)<300'],
    'http_req_duration{name:order}': ['p(95)<500'],
    server_errors: ['rate==0'],
    checks: ['rate==1'],
  },
};

const byte = () => 1 + Math.floor(Math.random() * 250);
/** Rate limits are on, so each shopper has an address of their own. */
const newIp = () => `10.${byte()}.${byte()}.${byte()}`;
const pick = (list) => list[Math.floor(Math.random() * list.length)];

function post(path, body, headers, name) {
  return http.post(API + path, JSON.stringify(body), {
    headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': newIp(), ...headers },
    tags: { name },
  });
}

export function setup() {
  const data = (response) => {
    if (response.status >= 300) fail(`${response.url}: ${response.body}`);
    return response.json('data');
  };
  const { accessToken } = data(
    post(
      '/auth/login',
      { email: 'admin@example.com', password: 'e2e-admin-password-1' },
      {},
      'setup',
    ),
  );
  const auth = { Authorization: `Bearer ${accessToken}` };
  const create = (path, body) => data(post(`/admin${path}`, body, auth, 'setup')).id;
  const firstId = (path) =>
    data(http.get(`${API}/admin${path}`, { headers: auth, tags: { name: 'setup' } }))[0].id;

  const categoryId = create('/categories', { name: 'Footwear' });
  const colorId = create('/attributes/colors', { name: 'Black', hexCode: '#1A1A1A' });
  const ageGroupId = firstId('/attributes/age-groups');
  const sizeId = firstId('/attributes/sizes');

  return Array.from({ length: PRODUCTS }, (_, index) => {
    const id = create('/products', {
      name: `Runner ${index}`,
      slug: `runner-${index}`,
      categoryId,
      ageGroupId,
      gender: 'UNISEX',
      productType: 'FOOTWEAR',
      description: 'A light everyday sneaker.',
      basePrice: 1200,
    });
    const variantId = create(`/products/${id}/variants`, {
      sizeId,
      colorId,
      sku: `LOAD-${index}`,
      price: 1200,
      stockQuantity: 1000,
    });
    const published = http.patch(
      `${API}/admin/products/${id}`,
      JSON.stringify({ status: 'ACTIVE' }),
      {
        headers: { ...auth, 'Content-Type': 'application/json', 'X-Forwarded-For': newIp() },
        tags: { name: 'setup' },
      },
    );
    data(published);
    return { slug: `runner-${index}`, variantId };
  });
}

function expectStatus(response, status, name) {
  serverErrors.add(response.status >= 500 || response.status === 0);
  return check(response, { [`${name} answers ${status}`]: (r) => r.status === status });
}

function uuid() {
  return 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () =>
    Math.floor(Math.random() * 16).toString(16),
  );
}

export default function shop(products) {
  const read = (path, name) =>
    http.get(API + path, { headers: { 'X-Forwarded-For': newIp() }, tags: { name } });

  expectStatus(read(`/products?page=${1 + Math.floor(Math.random() * 5)}`, 'list'), 200, 'list');
  sleep(Math.random());
  const product = pick(products);
  expectStatus(read(`/products/${product.slug}`, 'detail'), 200, 'detail');
  sleep(Math.random());

  // One visit in four ends in an order.
  if (Math.random() > 0.25) return;
  const added = post('/cart/items', { variantId: product.variantId, quantity: 1 }, {}, 'cart');
  if (!expectStatus(added, 201, 'cart')) return;
  const order = post(
    '/orders',
    {
      recipientName: 'Farhana Rahman',
      // A phone of its own: the same phone and amount twice in 2 minutes is refused.
      phone: `017${String(exec.scenario.iterationInTest).padStart(8, '0')}`,
      division: 'Dhaka',
      district: 'Dhaka',
      area: 'Dhanmondi',
      streetAddress: 'House 14, Road 7/A',
      paymentMethod: 'COD',
    },
    { 'X-Cart-Token': added.json('data.cartToken'), 'Idempotency-Key': uuid() },
    'order',
  );
  expectStatus(order, 201, 'order');
  sleep(Math.random());
}

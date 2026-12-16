import { test } from 'node:test';
import assert from 'node:assert/strict';
import { smoke } from './smoke.mjs';

const SITE = 'https://shop.test', API = 'https://api.shop.test';
const SECURE = {
  'strict-transport-security': 'max-age=31536000', 'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY', 'content-security-policy': `connect-src 'self' ${API}`,
};
const json = (body, status = 200, headers = {}) => new Response(JSON.stringify(body), { status, headers: { ...SECURE, 'access-control-allow-origin': SITE, ...headers } });
const page = (body) => new Response(body, { headers: SECURE });
const moved = (location) => () => new Response(null, { status: 301, headers: { location } });

/** A shop that is ready, as a list of answers that each test can change. */
const healthy = () => ({
  [`${API}/api/v1/health`]: () => json({ status: 'ok', database: 'connected' }),
  [`${API}/api/v1/admin/orders`]: () => json({}, 401),
  [`${API}/api/v1/settings/public`]: () => json({ data: { supportEmail: 'help@shop.test', supportPhone: '01811111111', storeAddress: 'Dhaka' } }),
  [`${API}/api/v1/products`]: () => json({ data: [{ slug: 'runner', image: { url: 'https://ik.imagekit.io/x/a.jpg' } }], meta: { total: 25 } }),
  'https://ik.imagekit.io/x/a.jpg': () => page(''),
  [`${SITE}/`]: () => page(`<link rel="canonical" href="${SITE}"/><h1>Shop</h1>`),
  [`${SITE}/products/runner`]: () => page('<h1>Runner</h1>'),
  [`${SITE}/robots.txt`]: () => page(`Disallow: /admin/\nDisallow: /account/\nDisallow: /cart\nDisallow: /checkout\nSitemap: ${SITE}/sitemap.xml`),
  [`${SITE}/sitemap.xml`]: () => page(`<loc>${SITE}/products/runner</loc>`),
  [`${SITE}/api/revalidate`]: () => json({}, 401),
  'http://shop.test/': moved(`${SITE}/`),
  'http://api.shop.test/': moved(`${API}/`),
});
async function failures(changes = {}, portOpen = false) {
  const answers = { ...healthy(), ...changes };
  const results = await smoke(SITE, API, {
    fetch: async (url) => (answers[url] ?? (() => new Response('', { status: 404 })))(),
    portOpen: async () => portOpen,
  });
  return results.filter(({ problem }) => problem).map(({ name }) => name);
}

test('smoke: a healthy shop passes', async () => assert.deepEqual(await failures(), []));
test('smoke: finds each mistake', async () => {
  const cases = [
    ['API and database', { [`${API}/api/v1/health`]: () => json({ status: 'error' }, 503) }],
    ['API accepts the site', { [`${API}/api/v1/health`]: () => json({ status: 'ok', database: 'connected' }, 200, { 'access-control-allow-origin': 'http://localhost:3000' }) }],
    ['Admin API needs a login', { [`${API}/api/v1/admin/orders`]: () => json({}) }],
    ['Store contact details', { [`${API}/api/v1/settings/public`]: () => json({ data: { supportEmail: 'a@b.c', supportPhone: '01700000000', storeAddress: 'Dhaka' } }) }],
    ['Home page', { [`${SITE}/`]: () => page('<link rel="canonical" href="http://localhost:3000"/><h1>x</h1>') }],
    ['Security headers', { [`${SITE}/`]: () => new Response(`<link rel="canonical" href="${SITE}"/><h1>x</h1>`) }],
    ['Product page', { [`${SITE}/products/runner`]: () => new Response('', { status: 500 }) }],
    ['Product photo', { 'https://ik.imagekit.io/x/a.jpg': () => new Response('', { status: 404 }) }],
    ['robots.txt', { [`${SITE}/robots.txt`]: () => page('Allow: /') }],
    ['Sitemap', { [`${SITE}/sitemap.xml`]: () => page('') }],
    ['Cache clearing needs the secret', { [`${SITE}/api/revalidate`]: () => json({}) }],
    ['HTTP redirects to HTTPS', { 'http://shop.test/': () => page('') }],
    ['Source files are private', { [`${API}/package.json`]: () => page('{}') }],
    ['20 or more products', { [`${API}/api/v1/products`]: () => json({ data: [{ slug: 'runner', image: { url: 'https://ik.imagekit.io/x/a.jpg' } }], meta: { total: 3 } }) }],
  ];
  for (const [name, changes] of cases) assert.deepEqual(await failures(changes), [name]);
  assert.deepEqual(await failures({}, true), ['Database port is closed']);
});
test('smoke: an unreachable server fails its checks without stopping the others', async () => {
  const down = () => { throw new TypeError('fetch failed'); };
  const failed = await failures({ [`${API}/api/v1/health`]: down });
  assert.deepEqual(failed, ['API and database', 'API accepts the site', 'Security headers']);
});

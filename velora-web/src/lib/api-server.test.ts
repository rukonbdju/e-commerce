import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS, getProduct, getProducts, getSettings } from './api-server';

const fetchMock = vi.fn();
const respond = (status: number, body: object) =>
  fetchMock.mockResolvedValueOnce(new Response(JSON.stringify(body), { status }));
const fail = (status: number) =>
  respond(status, { success: false, error: { code: 'X', message: 'No', details: [] } });

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock.mockReset());
  vi.stubEnv('REVALIDATE_SECRET', 'web-secret');
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it('identifies the web server and caches by tag', async () => {
  respond(200, { success: true, data: { slug: 'romper' } });
  expect(await getProduct('romper')).toEqual({ slug: 'romper' });
  const [url, options] = fetchMock.mock.calls[0]!;
  expect(url).toMatch(/\/products\/romper$/);
  expect(options).toMatchObject({
    headers: { 'X-Web-Secret': 'web-secret' },
    next: { revalidate: 60, tags: ['products', 'product:romper'] },
  });
});

it('returns null only for a product that does not exist', async () => {
  fail(404);
  expect(await getProduct('missing')).toBeNull();
  fail(500);
  await expect(getProduct('romper')).rejects.toThrow();
});

it('lists products with their total', async () => {
  respond(200, { success: true, data: [], meta: { page: 1, limit: 24, total: 30, totalPages: 2 } });
  expect(await getProducts({ q: 'a b', page: 2 }, 'no-store')).toEqual({
    products: [],
    total: 30,
    totalPages: 2,
  });
  expect(fetchMock.mock.calls[0]![0]).toMatch(/\/products\?q=a\+b&page=2$/);
});

it('falls back when the API is down during a build, but not at run time', async () => {
  fetchMock.mockRejectedValue(new TypeError('fetch failed'));
  await expect(getSettings()).rejects.toThrow();
  vi.stubEnv('NEXT_PHASE', 'phase-production-build');
  expect(await getSettings()).toEqual(DEFAULT_SETTINGS);
});

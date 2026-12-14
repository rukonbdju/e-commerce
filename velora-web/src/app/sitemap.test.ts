import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import robots from './robots';
import sitemap from './sitemap';

const fetchMock = vi.fn();
const origin = 'http://localhost:3000';

beforeEach(() => vi.stubGlobal('fetch', fetchMock.mockReset()));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it('lists the public pages', async () => {
  const page = (slug: string) => ({ slug, updatedAt: '2026-12-01T00:00:00.000Z' });
  const data = { categories: [page('shoes')], ageGroups: [page('kids')], products: [page('tee')] };
  fetchMock.mockResolvedValue(new Response(JSON.stringify({ success: true, data })));
  const entries = await sitemap();
  expect(entries.map(({ url }) => url)).toEqual(
    [
      '/',
      '/about',
      '/contact',
      '/faq',
      '/track-order',
      '/return-policy',
      '/privacy-policy',
      '/terms',
      '/categories/shoes',
      '/categories/kids',
      '/products/tee',
    ].map((path) => origin + path),
  );
  expect(entries.at(-1)!.lastModified).toBe('2026-12-01T00:00:00.000Z');
  expect(fetchMock.mock.calls[0]![1]).toMatchObject({
    next: { revalidate: 3600, tags: ['products', 'categories'] },
  });
});

it('keeps the fixed pages when the API is down during a build', async () => {
  fetchMock.mockRejectedValue(new TypeError('fetch failed'));
  await expect(sitemap()).rejects.toThrow();
  vi.stubEnv('NEXT_PHASE', 'phase-production-build');
  expect(await sitemap()).toHaveLength(8);
});

it('keeps robots out of private pages and names the sitemap', () => {
  expect(robots()).toEqual({
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/admin/', '/account/', '/cart', '/checkout', '/order-confirmation/', '/api/'],
      },
    ],
    sitemap: `${origin}/sitemap.xml`,
  });
});

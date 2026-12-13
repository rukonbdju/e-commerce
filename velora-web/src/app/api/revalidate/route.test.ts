import { revalidateTag } from 'next/cache';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { POST } from './route';

vi.mock('next/cache', () => ({ revalidateTag: vi.fn() }));

const post = (body: unknown, secret?: string) =>
  POST(
    new Request('http://localhost:3000/api/revalidate', {
      method: 'POST',
      headers: secret === undefined ? {} : { 'X-Revalidate-Secret': secret },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    }),
  );

beforeEach(() => {
  vi.mocked(revalidateTag).mockClear();
  vi.stubEnv('REVALIDATE_SECRET', 'web-secret');
});
afterEach(() => vi.unstubAllEnvs());

it('expires each tag at once', async () => {
  const response = await post({ tags: ['home', 'product:romper'] }, 'web-secret');
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ revalidated: true, tags: ['home', 'product:romper'] });
  expect(vi.mocked(revalidateTag).mock.calls).toEqual([
    ['home', { expire: 0 }],
    ['product:romper', { expire: 0 }],
  ]);
});

it('refuses a wrong or missing secret', async () => {
  expect((await post({ tags: ['home'] }, 'wrong')).status).toBe(401);
  expect((await post({ tags: ['home'] })).status).toBe(401);
  expect(revalidateTag).not.toHaveBeenCalled();
});

it('refuses everything when no secret is set', async () => {
  vi.stubEnv('REVALIDATE_SECRET', '');
  expect((await post({ tags: ['home'] }, '')).status).toBe(401);
});

it('refuses a body without tags', async () => {
  for (const body of ['not json', 'null', {}, { tags: 'home' }, { tags: [1] }]) {
    expect((await post(body, 'web-secret')).status).toBe(400);
  }
  expect(revalidateTag).not.toHaveBeenCalled();
});

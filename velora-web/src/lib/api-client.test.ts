import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setSession, useAuth, type Session } from '@/store/auth';
import {
  api,
  ApiError,
  changePassword,
  download,
  login,
  logout,
  restoreSession,
} from './api-client';

const session = (accessToken: string): Session => ({
  accessToken,
  user: { id: 1, fullName: 'Owner', email: 'owner@example.com', phone: null, role: 'ADMIN' },
});
const ok = (data: unknown, meta?: object) => Response.json({ success: true, data, meta });
const fail = (status: number, code: string, details: unknown[] = []) =>
  Response.json({ success: false, error: { code, message: `${code}!`, details } }, { status });

describe('api client', () => {
  const fetchMock = vi.fn<typeof fetch>();
  /** Only the new token works, as after the old one expired. */
  const respond = (refresh: () => Response) =>
    fetchMock.mockImplementation(async (url, init) => {
      if (String(url).endsWith('/auth/refresh')) return refresh();
      const authorization = new Headers(init?.headers).get('Authorization');
      return authorization === 'Bearer new' ? ok('data') : fail(401, 'UNAUTHORIZED');
    });
  const refreshes = () =>
    fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/auth/refresh')).length;

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
    useAuth.setState({ session: session('old'), signedOut: false });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    fetchMock.mockReset();
  });

  it('sends the token, filled-in query values and a JSON body', async () => {
    fetchMock.mockImplementation(async () => ok([1], { page: 1, total: 1 }));
    const query = { q: 'a&b', status: '', page: 1, categoryId: undefined };
    expect(await api.get('/admin/products', query)).toEqual({
      data: [1],
      meta: { page: 1, total: 1 },
    });
    expect(String(fetchMock.mock.calls[0]![0])).toMatch(
      /\/api\/v1\/admin\/products\?q=a%26b&page=1$/,
    );

    await api.post('/admin/products', { name: 'Romper' });
    const init = fetchMock.mock.calls[1]![1]!;
    expect(init).toMatchObject({ method: 'POST', body: '{"name":"Romper"}' });
    expect(new Headers(init.headers).get('Authorization')).toBe('Bearer old');
  });

  it('refreshes once for several expired requests, then repeats them', async () => {
    respond(() => ok(session('new')));
    const results = await Promise.all([api.get('/a'), api.get('/b'), api.get('/c')]);
    expect(results.map(({ data }) => data)).toEqual(['data', 'data', 'data']);
    expect(refreshes()).toBe(1);
  });

  it('downloads a file, with a new token if needed', async () => {
    const file = () => new Response('a,b', { headers: { 'Content-Type': 'text/csv' } });
    fetchMock.mockImplementation(async (url, init) => {
      if (String(url).endsWith('/auth/refresh')) return ok(session('new'));
      const authorization = new Headers(init?.headers).get('Authorization');
      return authorization === 'Bearer new' ? file() : fail(401, 'UNAUTHORIZED');
    });
    const blob = await download('/export', { from: '2026-12-01' });
    expect(await blob.text()).toBe('a,b');
    expect(String(fetchMock.mock.calls.at(-1)![0])).toMatch(/\/export\?from=2026-12-01$/);
  });

  it('turns a failed download into an error instead of a file', async () => {
    fetchMock.mockImplementation(async () => fail(400, 'VALIDATION_ERROR'));
    await expect(download('/export')).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
  });

  it('signs out when the refresh token is rejected', async () => {
    respond(() => fail(401, 'INVALID_REFRESH_TOKEN'));
    await expect(api.get('/a')).rejects.toMatchObject({ code: 'INVALID_REFRESH_TOKEN' });
    expect(useAuth.getState()).toEqual({ session: null, signedOut: true });
  });

  it.each([
    ['is rate limited', () => fail(429, 'RATE_LIMITED'), 429],
    [
      'cannot reach the API',
      () => {
        throw new TypeError('Failed to fetch');
      },
      0,
    ],
  ])('keeps the session when the refresh %s', async (_case, refresh, status) => {
    respond(refresh);
    await expect(api.get('/a')).rejects.toMatchObject({ status });
    expect(useAuth.getState()).toMatchObject({ session: session('old'), signedOut: false });
  });

  it('does not loop when the new token is refused too', async () => {
    fetchMock.mockImplementation(async (url) =>
      String(url).endsWith('/auth/refresh') ? ok(session('new')) : fail(401, 'UNAUTHORIZED'),
    );
    await expect(api.get('/a')).rejects.toMatchObject({ status: 401 });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('gives field messages by field name', async () => {
    const details = [
      { field: 'basePrice', messages: ['basePrice must be a number', 'other'] },
      { field: 'attributes.0.value', messages: ['value should not be empty'] },
      { variantId: 3 },
    ];
    fetchMock.mockImplementation(async () => fail(400, 'VALIDATION_ERROR', details));
    const error = await api.post('/a', {}).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).fields).toEqual({
      basePrice: 'This must be a number',
      'attributes.0.value': 'This should not be empty',
    });
  });

  it('explains a response that is not from the API', async () => {
    fetchMock.mockImplementation(async () => new Response('<html>', { status: 502 }));
    await expect(api.get('/a')).rejects.toMatchObject({ status: 502, code: 'BAD_RESPONSE' });
  });

  it('logs in, restores and logs out', async () => {
    setSession(null);
    fetchMock.mockImplementation(async () => ok(session('new')));
    await login('owner@example.com', 'secret');
    expect(useAuth.getState().session?.accessToken).toBe('new');

    useAuth.setState({ session: null, signedOut: false });
    await Promise.all([restoreSession(), restoreSession()]); // as React Strict Mode does
    expect(refreshes()).toBe(1);
    expect(useAuth.getState().session?.accessToken).toBe('new');

    await logout();
    expect(useAuth.getState()).toEqual({ session: null, signedOut: true });
  });

  it('continues with the new session after changing the password', async () => {
    fetchMock.mockImplementation(async () => ok(session('new')));
    await changePassword({ currentPassword: 'old-pass-1', password: 'new-pass-2' });
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(String(url)).toMatch(/\/account\/password$/);
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer old');
    expect(useAuth.getState().session?.accessToken).toBe('new');
  });
});

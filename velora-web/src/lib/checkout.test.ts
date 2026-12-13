import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setSession } from '@/store/auth';
import type { OrderRequest } from '@/types/order';
import { CART_TOKEN_KEY } from './cart';
import { claimOrder, placeOrder, retryOrder, useCheckoutAttempt } from './checkout';

const request: OrderRequest = {
  recipientName: 'Farhana Rahman',
  phone: '01712345678',
  division: 'Dhaka',
  district: 'Dhaka',
  area: 'Dhanmondi',
  streetAddress: 'House 14',
  paymentMethod: 'COD',
};
const draft = { request, items: [], estimatedDays: '1-2 Business Days' };

const ok = (data: unknown) => Response.json({ success: true, data });
const fail = (status: number, code: string) =>
  Response.json({ success: false, error: { code, message: `${code}!` } }, { status });

describe('checkout', () => {
  const fetchMock = vi.fn<typeof fetch>();
  const orders = () =>
    fetchMock.mock.calls
      .filter(([url]) => String(url).endsWith('/orders'))
      .map(([, init]) => ({
        key: new Headers(init?.headers).get('Idempotency-Key'),
        token: new Headers(init?.headers).get('X-Cart-Token'),
        body: JSON.parse(String(init?.body)) as unknown,
      }));
  const attempt = () => renderHook(() => useCheckoutAttempt()).result.current;

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
    localStorage.setItem(CART_TOKEN_KEY, 'cart-1');
    sessionStorage.clear();
    setSession(null);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    fetchMock.mockReset();
  });

  it('sends the order with a key and keeps the receipt', async () => {
    const { result } = renderHook(() => useCheckoutAttempt());
    expect(result.current).toBeNull();
    fetchMock.mockResolvedValue(ok({ orderNumber: 'VLR-1' }));
    await act(() => placeOrder(draft));
    expect(orders()).toEqual([
      { key: expect.stringMatching(/^[0-9a-f-]{36}$/), token: 'cart-1', body: request },
    ]);
    expect(result.current).toMatchObject({
      ...draft,
      guest: true,
      order: { orderNumber: 'VLR-1' },
    });
  });

  it.each([
    ['the connection is lost', () => Promise.reject(new TypeError('Failed to fetch'))],
    ['the server breaks', async () => new Response('<html>', { status: 502 })],
  ])('keeps the key when %s', async (_name, answer) => {
    fetchMock.mockImplementationOnce(answer);
    await expect(placeOrder(draft)).rejects.toThrow();
    const pending = attempt()!;
    expect(pending.order).toBeUndefined();

    fetchMock.mockResolvedValueOnce(fail(429, 'RATE_LIMITED'));
    await expect(retryOrder(pending)).rejects.toThrow();
    expect(attempt()).toEqual(pending);

    fetchMock.mockResolvedValueOnce(ok({ orderNumber: 'VLR-1' }));
    await retryOrder(pending);
    const [first, ...retries] = orders();
    expect(retries).toEqual([first, first]);
    expect(attempt()?.order?.orderNumber).toBe('VLR-1');
  });

  it('uses a new key after a refusal, and loads the cart again', async () => {
    fetchMock.mockImplementation(async (url) =>
      String(url).endsWith('/orders') ? fail(409, 'INSUFFICIENT_STOCK') : ok({ items: [] }),
    );
    await expect(placeOrder(draft)).rejects.toThrow('INSUFFICIENT_STOCK!');
    expect(attempt()).toBeNull();
    await expect(placeOrder(draft)).rejects.toThrow();
    const [first, second] = orders();
    expect(second?.key).not.toBe(first?.key);
    expect(fetchMock.mock.calls.some(([url]) => String(url).endsWith('/cart'))).toBe(true);
  });

  it('registers once when claiming the order has to be repeated', async () => {
    const session = {
      accessToken: 'jwt',
      user: { id: 1, fullName: 'F', email: 'f@example.com', phone: null, role: 'CUSTOMER' },
    };
    fetchMock.mockResolvedValueOnce(ok({ orderNumber: 'VLR-1' }));
    await placeOrder(draft);
    const placed = attempt()!;
    fetchMock.mockClear();
    fetchMock
      .mockResolvedValueOnce(ok(session))
      .mockResolvedValueOnce(fail(500, 'INTERNAL'))
      .mockResolvedValueOnce(ok({ orderNumber: 'VLR-1' }));
    const account = { email: 'f@example.com', password: 'secret123' };
    await expect(claimOrder(placed, account)).rejects.toThrow();
    expect(attempt()?.guest).toBe(true);
    await claimOrder(placed, account);
    expect(attempt()?.guest).toBe(false);
    const calls = fetchMock.mock.calls.map(([url]) => String(url).split('/api/v1')[1]);
    expect(calls).toEqual(['/auth/register', '/orders/claim', '/orders/claim']);
    expect(new Headers(fetchMock.mock.calls[2]?.[1]?.headers).get('Idempotency-Key')).toBe(
      placed.key,
    );
  });
});

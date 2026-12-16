import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setSession, useAuth, type Session } from '@/store/auth';
import { useCart } from '@/store/cart';
import { addToCart, CART_TOKEN_KEY, removeFromCart, setQuantity, syncCart } from './cart';

const session = (role: 'ADMIN' | 'CUSTOMER'): Session => ({
  accessToken: 'jwt',
  user: { id: 1, fullName: 'Rahim', email: 'rahim@example.com', phone: null, role },
});

const cart = (cartToken: string | null, quantity: number, variantId = 4) => ({
  cartToken,
  itemsCount: quantity,
  items: quantity > 0 ? [{ id: 9, variantId, quantity }] : [],
});

const ok = (data: unknown) => Response.json({ success: true, data });
const fail = (status: number, code: string) =>
  Response.json({ success: false, error: { code, message: `${code}!` } }, { status });

describe('cart', () => {
  const fetchMock = vi.fn<typeof fetch>();
  const sent = () =>
    fetchMock.mock.calls.map(([url, init]) => ({
      request: `${init?.method} ${String(url).split('/api/v1')[1]}`,
      token: new Headers(init?.headers).get('X-Cart-Token'),
      body: init?.body ? (JSON.parse(String(init.body)) as unknown) : undefined,
    }));

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
    localStorage.clear();
    useAuth.setState({ session: null, signedOut: false });
    useCart.setState({ cart: null, error: null, addedPrices: {}, drawerOpen: false });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    fetchMock.mockReset();
  });

  it('asks for nothing until a guest has a cart', async () => {
    await syncCart();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(useCart.getState().cart).toMatchObject({ itemsCount: 0, items: [] });
  });

  it('uses the first cart for a second add made at the same time', async () => {
    fetchMock.mockImplementation(async (_url, init) => {
      const token = new Headers(init?.headers).get('X-Cart-Token');
      return ok(cart(token ?? 'new-token', token ? 2 : 1));
    });
    const variant = { id: 4, effectivePrice: 1000 };
    await Promise.all([addToCart(variant), addToCart(variant)]);
    const body = { variantId: 4, quantity: 1 };
    expect(sent()).toEqual([
      { request: 'POST /cart/items', token: null, body },
      { request: 'POST /cart/items', token: 'new-token', body },
    ]);
    expect(useCart.getState().cart?.itemsCount).toBe(2);
    expect(localStorage.getItem(CART_TOKEN_KEY)).toBe('new-token');
  });

  it('remembers the price seen when adding, until the item is removed', async () => {
    fetchMock.mockImplementation(async () => ok(cart('t', 1)));
    await addToCart({ id: 4, effectivePrice: 1000 });
    useCart.setState({ cart: null, addedPrices: {} }); // a reload
    await syncCart();
    expect(useCart.getState().addedPrices).toEqual({ 4: 1000 });
    fetchMock.mockImplementation(async () => ok(cart('t', 0)));
    await removeFromCart(9);
    expect(useCart.getState().addedPrices).toEqual({});
    expect(sent().at(-1)).toMatchObject({ request: 'DELETE /cart/items/9', token: 't' });
  });

  it('shows the cart as it is now when a change is refused', async () => {
    localStorage.setItem(CART_TOKEN_KEY, 't');
    fetchMock.mockImplementation(async (_url, init) =>
      init?.method === 'PATCH' ? fail(409, 'INSUFFICIENT_STOCK') : ok(cart('t', 2)),
    );
    await expect(setQuantity(9, 5)).rejects.toMatchObject({ code: 'INSUFFICIENT_STOCK' });
    expect(useCart.getState().cart?.itemsCount).toBe(2);
    // A failure does not hold up what comes after it.
    await syncCart();
    expect(useCart.getState().error).toBeNull();
  });

  it('merges the guest cart when a customer logs in, and forgets its token', async () => {
    localStorage.setItem(CART_TOKEN_KEY, 't');
    setSession(session('CUSTOMER'));
    fetchMock.mockImplementation(async () => ok(cart(null, 3)));
    await syncCart();
    await syncCart();
    expect(sent()).toEqual([
      { request: 'POST /cart/merge', token: 't', body: undefined },
      { request: 'GET /cart', token: null, body: undefined },
    ]);
    expect(localStorage.getItem(CART_TOKEN_KEY)).toBeNull();
  });

  it('keeps the guest token when merging fails, to try again later', async () => {
    localStorage.setItem(CART_TOKEN_KEY, 't');
    setSession(session('CUSTOMER'));
    fetchMock.mockImplementation(async () => fail(500, 'INTERNAL_SERVER_ERROR'));
    await syncCart();
    expect(useCart.getState().error).toMatchObject({ status: 500 });
    expect(localStorage.getItem(CART_TOKEN_KEY)).toBe('t');
  });

  it('keeps an item added as a guest while the session of a customer was coming back', async () => {
    let answerAdd = (_response: Response) => {};
    fetchMock.mockImplementationOnce(() => new Promise((resolve) => (answerAdd = resolve)));
    const added = addToCart({ id: 4, effectivePrice: 1000 });
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledOnce());
    setSession(session('CUSTOMER'));
    const synced = syncCart(); // what CartSync does for the new customer ID
    answerAdd(ok(cart('new-token', 1)));
    fetchMock.mockImplementation(async (url) =>
      ok(cart(null, String(url).endsWith('/cart/merge') ? 1 : 0)),
    );
    await Promise.all([added, synced]);
    expect(sent().slice(1)).toEqual([
      { request: 'POST /cart/merge', token: 'new-token', body: undefined },
    ]);
    expect(useCart.getState().cart?.itemsCount).toBe(1);
    expect(localStorage.getItem(CART_TOKEN_KEY)).toBeNull();
  });

  it('treats an admin as a guest, and goes on as one when the session has ended', async () => {
    localStorage.setItem(CART_TOKEN_KEY, 't');
    setSession(session('ADMIN'));
    fetchMock.mockImplementation(async (url, init) => {
      if (String(url).endsWith('/auth/refresh')) return fail(401, 'INVALID_REFRESH_TOKEN');
      return new Headers(init?.headers).has('Authorization')
        ? fail(401, 'UNAUTHORIZED')
        : ok(cart('t', 1));
    });
    await syncCart();
    expect(useCart.getState()).toMatchObject({ cart: { itemsCount: 1 }, error: null });
  });

  it('works without storage', async () => {
    const blocked = () => {
      throw new DOMException('Blocked', 'SecurityError');
    };
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(blocked);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(blocked);
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(blocked);
    fetchMock.mockImplementation(async () => ok(cart('t', 1)));
    await addToCart({ id: 4, effectivePrice: 1000 });
    await syncCart();
    expect(sent().at(-1)).toMatchObject({ request: 'GET /cart', token: 't' });
    fetchMock.mockImplementation(async () => ok(cart(null, 0)));
    await syncCart();
  });
});

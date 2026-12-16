import { useAuth } from '@/store/auth';
import { useCart } from '@/store/cart';
import type { Cart } from '@/types/cart';
import { api, ApiError, type ApiResult } from './api-client';
import { readStored, writeStored } from './storage';

export const CART_TOKEN_KEY = 'velora-cart-token';
const PRICES_KEY = 'velora-cart-prices';

const EMPTY_CART: Cart = {
  cartToken: null,
  itemsCount: 0,
  subtotal: 0,
  freeDeliveryThreshold: null,
  qualifiesForFreeDelivery: false,
  amountToFreeDelivery: 0,
  items: [],
};

function readPrices(): Record<number, number> {
  try {
    const prices: unknown = JSON.parse(readStored('local', PRICES_KEY) ?? '{}');
    return prices && typeof prices === 'object' ? (prices as Record<number, number>) : {};
  } catch {
    return {};
  }
}

export const isCustomer = () => useAuth.getState().session?.user.role === 'CUSTOMER';

/** Says whose cart a request is about. */
export function tokenHeader(): Record<string, string> {
  const token = readStored('local', CART_TOKEN_KEY);
  return token ? { 'X-Cart-Token': token } : {};
}

/** Puts a cart on screen, and keeps the prices of only the items in it. */
function show(cart: Cart, prices = readPrices()): void {
  // Only a guest's cart has a token. The session may have come back while the request was on its
  // way: the token is then kept for the sync that follows, which merges the cart.
  if (cart.cartToken || !isCustomer()) writeStored('local', CART_TOKEN_KEY, cart.cartToken);
  const addedPrices = Object.fromEntries(
    cart.items.flatMap(({ variantId }) => {
      const price = prices[variantId];
      return price === undefined ? [] : [[variantId, price]];
    }),
  );
  writeStored('local', PRICES_KEY, cart.items.length > 0 ? JSON.stringify(addedPrices) : null);
  useCart.setState({ cart, addedPrices, error: null });
}

let queue: Promise<unknown> = Promise.resolve();

/** One request at a time: two first adds at once would create two guest carts. */
export function inTurn<T>(run: () => Promise<T>): Promise<T> {
  const result = queue.then(run);
  queue = result.catch(() => {});
  return result;
}

/** Sends again as a guest if the session turned out to have ended. */
async function send(request: () => Promise<ApiResult<Cart>>): Promise<Cart> {
  try {
    return (await request()).data;
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401) throw error;
    if (useAuth.getState().session) throw error;
    return (await request()).data;
  }
}

async function load(): Promise<void> {
  const hasToken = readStored('local', CART_TOKEN_KEY) !== null;
  if (isCustomer() && hasToken) {
    const { data } = await api.post<Cart>('/cart/merge', undefined, tokenHeader());
    writeStored('local', CART_TOKEN_KEY, null);
    show(data);
  } else if (isCustomer() || hasToken) {
    show(await send(() => api.get<Cart>('/cart', undefined, tokenHeader())));
  } else {
    show(EMPTY_CART);
  }
}

/** Loads the cart with live prices and stock. A customer's guest cart is merged first. */
export function syncCart(): Promise<void> {
  return inTurn(async () => {
    try {
      await load();
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      useCart.setState({ error });
    }
  });
}

/** Shows the cart as it is now when the API refuses a change, then throws what it said. */
function change(request: () => Promise<ApiResult<Cart>>, prices?: Record<number, number>) {
  return inTurn(async () => {
    try {
      show(await send(request), prices && { ...readPrices(), ...prices });
    } catch (error) {
      if (error instanceof ApiError && (error.status === 404 || error.status === 409)) {
        await load().catch(() => {}); // the refusal is what matters
      }
      throw error;
    }
  });
}

/** `effectivePrice` is the price the customer saw. */
export const addToCart = (
  { id, effectivePrice }: { id: number; effectivePrice: number },
  quantity = 1,
): Promise<void> =>
  change(() => api.post<Cart>('/cart/items', { variantId: id, quantity }, tokenHeader()), {
    [id]: effectivePrice,
  });

export const setQuantity = (itemId: number, quantity: number): Promise<void> =>
  change(() => api.patch<Cart>(`/cart/items/${itemId}`, { quantity }, tokenHeader()));

export const removeFromCart = (itemId: number): Promise<void> =>
  change(() => api.delete<Cart>(`/cart/items/${itemId}`, tokenHeader()));

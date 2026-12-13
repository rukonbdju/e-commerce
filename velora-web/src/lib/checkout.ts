import { useMemo, useSyncExternalStore } from 'react';
import type { CartItem } from '@/types/cart';
import type { OrderRequest, PlacedOrder } from '@/types/order';
import { api, ApiError, register } from './api-client';
import { inTurn, isCustomer, syncCart, tokenHeader } from './cart';
import { readStored, writeStored } from './storage';

const ATTEMPT_KEY = 'velora-checkout';

/**
 * The last order this tab sent. Without `order`, nobody knows yet whether the API received it.
 * With it, this is the receipt: the API doesn't return the items or the address.
 */
export interface CheckoutAttempt {
  /** The `Idempotency-Key`: sending it again never orders twice. */
  key: string;
  request: OrderRequest;
  items: CartItem[];
  estimatedDays: string | null;
  /** True until the order belongs to an account. */
  guest: boolean;
  order?: PlacedOrder;
}

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const readAttempt = () => readStored('session', ATTEMPT_KEY);

function saveAttempt(attempt: CheckoutAttempt | null): void {
  writeStored('session', ATTEMPT_KEY, attempt && JSON.stringify(attempt));
  listeners.forEach((listener) => listener());
}

function parseAttempt(stored: string | null): CheckoutAttempt | null {
  try {
    return JSON.parse(stored ?? 'null') as CheckoutAttempt | null;
  } catch {
    return null;
  }
}

/** The last attempt, null if there is none, or undefined while the page is hydrating. */
export function useCheckoutAttempt(): CheckoutAttempt | null | undefined {
  const stored = useSyncExternalStore(subscribe, readAttempt, () => undefined);
  return useMemo(() => (stored === undefined ? undefined : parseAttempt(stored)), [stored]);
}

/** Whether the API surely did not create the order, rather than its answer getting lost. */
function isRefusal(error: unknown, isRetry: boolean): boolean {
  if (!(error instanceof ApiError) || error.status < 400 || error.status >= 500) return false;
  // These come before the API looks up the key, so they say nothing about the first try.
  return !(isRetry && (error.status === 401 || error.status === 429));
}

async function send(attempt: CheckoutAttempt, isRetry: boolean): Promise<PlacedOrder> {
  try {
    const { data: order } = await inTurn(() =>
      api.post<PlacedOrder>('/orders', attempt.request, {
        ...tokenHeader(),
        'Idempotency-Key': attempt.key,
      }),
    );
    saveAttempt({ ...attempt, order });
    return order;
  } catch (error) {
    if (isRefusal(error, isRetry)) {
      saveAttempt(null);
      void syncCart(); // shows the stock or prices that it was refused for
    }
    throw error;
  }
}

export function placeOrder(
  draft: Pick<CheckoutAttempt, 'request' | 'items' | 'estimatedDays'>,
): Promise<PlacedOrder> {
  const attempt = { ...draft, key: crypto.randomUUID(), guest: !isCustomer() };
  saveAttempt(attempt);
  return send(attempt, false);
}

/** Sends the same order again after its answer got lost. */
export const retryOrder = (attempt: CheckoutAttempt): Promise<PlacedOrder> => send(attempt, true);

/** Moves a guest's order into their account, which is created first unless they have one. */
export async function claimOrder(
  attempt: CheckoutAttempt,
  { email, password }: { email: string; password: string },
): Promise<void> {
  if (!isCustomer()) {
    const { recipientName: fullName, phone } = attempt.request;
    await register({ fullName, phone, email, password });
  }
  await api.post('/orders/claim', undefined, { 'Idempotency-Key': attempt.key });
  saveAttempt({ ...attempt, guest: false });
}

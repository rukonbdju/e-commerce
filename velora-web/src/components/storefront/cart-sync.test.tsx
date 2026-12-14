import { act, render, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { ApiError, restoreSession } from '@/lib/api-client';
import { syncCart } from '@/lib/cart';
import { CUSTOMER_KEY, setSession, useAuth, type Session } from '@/store/auth';
import { CartSync } from './cart-sync';

vi.mock('@/lib/api-client', async (original) => ({
  ...(await original<typeof import('@/lib/api-client')>()),
  restoreSession: vi.fn(),
}));
vi.mock('@/lib/cart', async (original) => ({
  ...(await original<typeof import('@/lib/cart')>()),
  syncCart: vi.fn(async () => {}),
}));

const session = (id = 1, role: 'ADMIN' | 'CUSTOMER' = 'CUSTOMER'): Session => ({
  accessToken: 'jwt',
  user: { id, fullName: 'Rahim', email: 'rahim@example.com', phone: null, role },
});

/** What another tab does to the shared storage. */
function elsewhere(newValue: string | null) {
  if (newValue === null) localStorage.removeItem(CUSTOMER_KEY);
  else localStorage.setItem(CUSTOMER_KEY, newValue);
  act(() => {
    window.dispatchEvent(new StorageEvent('storage', { key: CUSTOMER_KEY, newValue }));
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  useAuth.setState({ session: null, signedOut: false });
  vi.mocked(restoreSession).mockImplementation(async () => setSession(session()));
});

it('does not ask for the session of a guest', async () => {
  render(<CartSync />);
  await waitFor(() => expect(syncCart).toHaveBeenCalledOnce());
  expect(restoreSession).not.toHaveBeenCalled();
});

it('restores a customer after a reload, before loading the bag', async () => {
  localStorage.setItem(CUSTOMER_KEY, '1');
  const loadedFor: unknown[] = [];
  vi.mocked(syncCart).mockImplementationOnce(async () => {
    loadedFor.push(useAuth.getState().session?.user.id);
  });
  render(<CartSync />);
  await waitFor(() => expect(syncCart).toHaveBeenCalled());
  expect(restoreSession).toHaveBeenCalledOnce();
  expect(syncCart).toHaveBeenCalledOnce();
  expect(loadedFor).toEqual([1]);
});

it('shows the guest bag when the session has ended', async () => {
  localStorage.setItem(CUSTOMER_KEY, '1');
  vi.mocked(restoreSession).mockImplementation(async () => {
    setSession(null);
    throw new ApiError(401, 'INVALID_REFRESH_TOKEN', 'Ended');
  });
  render(<CartSync />);
  await waitFor(() => expect(syncCart).toHaveBeenCalled());
  expect(localStorage.getItem(CUSTOMER_KEY)).toBeNull();
});

it('remembers customers only', () => {
  setSession(session(7));
  expect(localStorage.getItem(CUSTOMER_KEY)).toBe('7');
  setSession(session(1, 'ADMIN'));
  expect(localStorage.getItem(CUSTOMER_KEY)).toBeNull();
});

it('follows a login and a logout in another tab', async () => {
  render(<CartSync />);
  elsewhere('1');
  await waitFor(() => expect(useAuth.getState().session?.user.id).toBe(1));
  elsewhere('1');
  expect(restoreSession).toHaveBeenCalledOnce();
  elsewhere(null);
  expect(useAuth.getState().session).toBeNull();
});

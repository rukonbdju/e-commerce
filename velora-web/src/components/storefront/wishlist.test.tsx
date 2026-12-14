import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import { api, ApiError } from '@/lib/api-client';
import { addToCart } from '@/lib/cart';
import { setSession, useAuth, type Session } from '@/store/auth';
import { useToasts } from '@/store/toast';
import { useWishlist } from '@/store/wishlist';
import type { ProductCardData, ProductDetail } from '@/types/storefront';
import { WishlistHeart } from './wishlist-heart';
import { WishlistSync } from './wishlist-sync';
import { WishlistView } from './wishlist-view';

const router = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => router }));
vi.mock('@/lib/api-client', async (original) => ({
  ...(await original<typeof import('@/lib/api-client')>()),
  api: { get: vi.fn(), post: vi.fn(), delete: vi.fn() },
}));
vi.mock('@/lib/cart', async (original) => ({
  ...(await original<typeof import('@/lib/cart')>()),
  addToCart: vi.fn(async () => {}),
}));

const session = (id = 1, role: 'ADMIN' | 'CUSTOMER' = 'CUSTOMER'): Session => ({
  accessToken: 'jwt',
  user: { id, fullName: 'Rahim', email: 'rahim@example.com', phone: null, role },
});

const card = (id: number, name: string, inStock = true) =>
  ({
    id,
    name,
    slug: `product-${id}`,
    image: null,
    hoverImage: null,
    price: 1000,
    salePrice: null,
    effectivePrice: 1000,
    colors: [],
    inStock,
  }) as unknown as ProductCardData;

const detail = {
  ...card(1, 'Shirt'),
  images: [],
  variants: ['M', 'L'].map((name, index) => ({
    id: 11 + index,
    sku: name,
    size: { id: index + 1, name, sizeGroup: 'ADULT_APPAREL', sortOrder: index },
    color: { id: 1, name: 'Black', hexCode: '#1A1A1A' },
    price: 1000,
    salePrice: null,
    effectivePrice: 1000,
    stockQuantity: 5,
    inStock: true,
  })),
} as unknown as ProductDetail;

const heart = (name = 'Shirt') => screen.getByRole('button', { name: `Add ${name} to wishlist` });

beforeEach(() => {
  vi.clearAllMocks();
  useAuth.setState({ session: null, signedOut: false });
  useWishlist.setState({ loaded: [], changes: {} });
  useToasts.setState(useToasts.getInitialState());
  vi.mocked(api.get).mockImplementation(async (path) => ({
    data: path === '/wishlist' ? [card(1, 'Shirt'), card(2, 'Sandal', false)] : detail,
  }));
  vi.mocked(api.post).mockResolvedValue({ data: {} });
  vi.mocked(api.delete).mockResolvedValue({ data: {} });
});

it('sends guests to the login page, and back here afterwards', async () => {
  window.history.replaceState(null, '', '/products/shirt?x=1');
  render(<WishlistHeart productId={1} productName="Shirt" />);
  await userEvent.click(heart());
  expect(router.push).toHaveBeenCalledWith('/login?next=%2Fproducts%2Fshirt%3Fx%3D1');
  expect(api.post).not.toHaveBeenCalled();
});

it('saves and removes a product', async () => {
  setSession(session());
  render(<WishlistHeart productId={1} productName="Shirt" />);
  await userEvent.click(heart());
  expect(api.post).toHaveBeenCalledWith('/wishlist', { productId: 1 });
  expect(heart()).toHaveAttribute('aria-pressed', 'true');
  await userEvent.click(heart());
  expect(api.delete).toHaveBeenCalledWith('/wishlist/1');
  expect(heart()).toHaveAttribute('aria-pressed', 'false');
});

it('undoes the heart and says why when saving fails', async () => {
  setSession(session());
  vi.mocked(api.post).mockRejectedValue(new ApiError(404, 'PRODUCT_NOT_FOUND', 'Gone.'));
  render(<WishlistHeart productId={1} productName="Shirt" />);
  await userEvent.click(heart());
  await waitFor(() => expect(heart()).toHaveAttribute('aria-pressed', 'false'));
  expect(JSON.stringify(useToasts.getState())).toContain('Gone.');
});

it('loads the list of whoever is logged in, and nothing for guests and admins', async () => {
  render(<WishlistSync />);
  expect(api.get).not.toHaveBeenCalled();
  act(() => setSession(session()));
  await waitFor(() => expect(useWishlist.getState().loaded).toEqual([1, 2]));
  act(() => setSession(null));
  expect(useWishlist.getState().loaded).toEqual([]);
  act(() => setSession(session(9, 'ADMIN')));
  expect(api.get).toHaveBeenCalledOnce();
});

it('keeps the other hearts when one is clicked before the list arrives', async () => {
  let arrive = () => {};
  vi.mocked(api.get).mockReturnValue(
    new Promise((resolve) => {
      arrive = () => resolve({ data: [card(1, 'Shirt'), card(2, 'Sandal')] });
    }),
  );
  setSession(session());
  render(
    <>
      <WishlistSync />
      <WishlistHeart productId={1} productName="Shirt" />
      <WishlistHeart productId={2} productName="Sandal" />
      <WishlistHeart productId={3} productName="Cap" />
    </>,
  );
  await userEvent.click(heart('Cap'));
  await act(async () => arrive());
  for (const name of ['Shirt', 'Sandal', 'Cap']) {
    expect(heart(name)).toHaveAttribute('aria-pressed', 'true');
  }
});

it('moves a product to the bag in the chosen size', async () => {
  setSession(session());
  render(<WishlistView />);
  await userEvent.click(await screen.findByRole('button', { name: 'Move Shirt to bag' }));
  expect(screen.getByRole('button', { name: 'Sandal is out of stock' })).toBeDisabled();

  const dialog = within(screen.getByRole('dialog', { hidden: true }));
  const submit = await dialog.findByRole('button', { name: 'Move to bag', hidden: true });
  await userEvent.click(submit);
  expect(dialog.getByText('Please select an available size.')).toBeInTheDocument();
  expect(addToCart).not.toHaveBeenCalled();

  await userEvent.click(dialog.getByRole('button', { name: 'Select size L', hidden: true }));
  await userEvent.click(submit);
  expect(addToCart).toHaveBeenCalledWith(expect.objectContaining({ id: 12 }));
  expect(api.delete).toHaveBeenCalledWith('/wishlist/1');
  await waitFor(() => expect(screen.queryByText('Shirt')).not.toBeInTheDocument());
  expect(screen.getByText('Sandal')).toBeInTheDocument();
});

it('says when the wishlist is empty', async () => {
  vi.mocked(api.get).mockResolvedValue({ data: [] });
  setSession(session());
  render(<WishlistView />);
  expect(await screen.findByText('Your wishlist is empty')).toBeInTheDocument();
});

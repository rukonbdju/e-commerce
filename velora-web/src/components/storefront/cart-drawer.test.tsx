import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api-client';
import { removeFromCart, setQuantity, syncCart } from '@/lib/cart';
import { useCart } from '@/store/cart';
import type { Cart, CartItem } from '@/types/cart';
import { CartDrawer } from './cart-drawer';
import { CartSync } from './cart-sync';
import { CartView } from './cart-view';

vi.mock('@/lib/cart', async (original) => ({
  ...(await original<typeof import('@/lib/cart')>()),
  syncCart: vi.fn(async () => {}),
  setQuantity: vi.fn(async () => {}),
  removeFromCart: vi.fn(async () => {}),
}));

const item = (values: Partial<CartItem> = {}): CartItem => ({
  id: 9,
  variantId: 4,
  sku: 'SKU-4',
  product: { id: 1, name: 'Linen Shirt', slug: 'linen-shirt' },
  image: { url: 'https://ik.imagekit.io/velora/a.jpg', altText: null },
  size: 'M',
  color: 'Black',
  price: 1225,
  salePrice: null,
  effectivePrice: 1225,
  quantity: 2,
  lineTotal: 2450,
  available: 5,
  stockWarning: false,
  ...values,
});

const cart = (items: CartItem[], values: Partial<Cart> = {}): Cart => ({
  cartToken: 't',
  itemsCount: items.reduce((sum, { quantity }) => sum + quantity, 0),
  subtotal: 2450,
  freeDeliveryThreshold: 3000,
  qualifiesForFreeDelivery: false,
  amountToFreeDelivery: 550,
  items,
  ...values,
});

const show = (value: Cart | null, addedPrices = {}) =>
  useCart.setState({ cart: value, addedPrices, error: null, drawerOpen: true });

const button = (name: string) => screen.getByRole('button', { name });

beforeEach(() => {
  vi.clearAllMocks();
  show(cart([item()]));
});

describe('CartDrawer', () => {
  it('lists the items, the subtotal and what is missing for free delivery', async () => {
    render(<CartDrawer />);
    const drawer = within(screen.getByRole('dialog', { name: 'Your Bag (2)' }));
    expect(drawer.getByRole('link', { name: 'Linen Shirt' })).toHaveAttribute(
      'href',
      '/products/linen-shirt',
    );
    expect(drawer.getByText('Black · M')).toBeInTheDocument();
    expect(drawer.getByText('Add ৳550 more for Free Delivery')).toBeInTheDocument();
    expect(drawer.getAllByText('৳2,450')).toHaveLength(2);
    expect(drawer.getByRole('link', { name: 'Proceed to COD Checkout' })).toHaveAttribute(
      'href',
      '/checkout',
    );
    await userEvent.click(button('Close'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('says when delivery is free, and nothing when the store has none', () => {
    show(cart([item()], { qualifiesForFreeDelivery: true, amountToFreeDelivery: 0 }));
    render(<CartDrawer />);
    expect(screen.getByText('Your order has free delivery.')).toBeInTheDocument();
    act(() => show(cart([item()], { freeDeliveryThreshold: null })));
    expect(screen.queryByText(/free delivery/i)).not.toBeInTheDocument();
  });

  it('changes the quantity between 1 and the stock', async () => {
    render(<CartDrawer />);
    await userEvent.click(button('Increase quantity'));
    expect(setQuantity).toHaveBeenLastCalledWith(9, 3);
    await userEvent.click(button('Decrease quantity'));
    expect(setQuantity).toHaveBeenLastCalledWith(9, 1);

    vi.clearAllMocks();
    act(() => show(cart([item({ quantity: 1, available: 1 })])));
    await userEvent.click(button('Increase quantity'));
    await userEvent.click(button('Decrease quantity'));
    expect(setQuantity).not.toHaveBeenCalled();
  });

  it('shows why a change was refused', async () => {
    vi.mocked(setQuantity).mockRejectedValueOnce(
      new ApiError(409, 'INSUFFICIENT_STOCK', 'Only 2 in stock.'),
    );
    render(<CartDrawer />);
    await userEvent.click(button('Increase quantity'));
    expect(await screen.findByRole('alert')).toHaveTextContent('Only 2 in stock.');
  });

  it('removes an item and keeps the focus in the drawer', async () => {
    vi.mocked(removeFromCart).mockImplementationOnce(async () => show(cart([])));
    render(<CartDrawer />);
    await userEvent.click(button('Remove Linen Shirt, Black, M'));
    expect(removeFromCart).toHaveBeenCalledWith(9);
    expect(screen.getByRole('link', { name: 'Continue Shopping' })).toBeInTheDocument();
    expect(screen.queryByText('Subtotal')).not.toBeInTheDocument();
    await waitFor(() => expect(document.body).not.toHaveFocus());
  });

  it('blocks checkout until a stock warning is solved (TC-CRT-05)', async () => {
    show(cart([item({ quantity: 8, available: 3, stockWarning: true })]));
    render(<CartDrawer />);
    expect(screen.getByText('Only 3 left. Please reduce the quantity.')).toBeInTheDocument();
    expect(button('Proceed to COD Checkout')).toBeDisabled();
    await userEvent.click(button('Decrease quantity'));
    expect(setQuantity).toHaveBeenCalledWith(9, 3);

    act(() => show(cart([item({ available: 0, stockWarning: true })], { subtotal: 0 })));
    expect(screen.getByText('No longer available. Please remove it.')).toBeInTheDocument();
    expect(button('Decrease quantity')).toHaveAttribute('aria-disabled', 'true');
  });

  it('points out a price that changed since the item was added', () => {
    show(cart([item()]), { 4: 1000 });
    render(<CartDrawer />);
    expect(screen.getByText('Price changed: was ৳1,000 when you added it.')).toBeInTheDocument();
    act(() => show(cart([item()]), { 4: 1225 }));
    expect(screen.queryByText(/price changed/i)).not.toBeInTheDocument();
  });
});

describe('CartView', () => {
  it('checks the bag again when coming from another page', () => {
    render(<CartView />);
    expect(syncCart).toHaveBeenCalledOnce();
    expect(screen.getByRole('region', { name: 'Summary' })).toBeInTheDocument();
  });

  it('waits for the bag, and offers to try again when it cannot load', async () => {
    show(null);
    render(<CartView />);
    expect(screen.getByRole('status', { name: 'Loading your bag' })).toBeInTheDocument();
    expect(syncCart).not.toHaveBeenCalled();
    act(() => useCart.setState({ error: new ApiError(0, 'NETWORK', 'Offline') }));
    expect(screen.getByRole('alert')).toHaveTextContent('Offline');
    await userEvent.click(button('Try again'));
    expect(syncCart).toHaveBeenCalledOnce();
  });
});

describe('CartSync', () => {
  it('follows the other tabs', () => {
    render(<CartSync />);
    expect(syncCart).toHaveBeenCalledTimes(1);
    window.dispatchEvent(new StorageEvent('storage', { key: 'other' }));
    expect(syncCart).toHaveBeenCalledTimes(1);
    window.dispatchEvent(new StorageEvent('storage', { key: 'velora-cart-token' }));
    expect(syncCart).toHaveBeenCalledTimes(2);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(syncCart).toHaveBeenCalledTimes(3);
  });
});

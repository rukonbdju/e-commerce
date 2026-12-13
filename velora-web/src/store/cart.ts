import { create } from 'zustand';
import type { ApiError } from '@/lib/api-client';
import type { Cart } from '@/types/cart';

interface CartState {
  /** Null until it has loaded. Change it only through `lib/cart.ts`. */
  cart: Cart | null;
  /** Why the cart could not be loaded. */
  error: ApiError | null;
  /** The price of each variant when it was added in this browser. */
  addedPrices: Record<number, number>;
  drawerOpen: boolean;
}

export const useCart = create<CartState>(() => ({
  cart: null,
  error: null,
  addedPrices: {},
  drawerOpen: false,
}));

export const setCartDrawer = (drawerOpen: boolean) => useCart.setState({ drawerOpen });

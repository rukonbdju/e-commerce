import { create } from 'zustand';

interface WishlistState {
  /** The IDs of the saved products when the list was loaded; empty for guests. */
  loaded: number[];
  /**
   * What the customer changed since, by product ID. Kept apart, so that a change made before
   * the list arrives, or when it can't be loaded, says nothing about other products.
   */
  changes: Record<number, boolean>;
}

/** Change it only through `lib/wishlist.ts`. */
export const useWishlist = create<WishlistState>(() => ({ loaded: [], changes: {} }));

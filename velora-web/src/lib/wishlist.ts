import { useAuth } from '@/store/auth';
import { useWishlist } from '@/store/wishlist';
import type { ProductCardData } from '@/types/storefront';
import { api } from './api-client';
import { isCustomer } from './cart';

const customerId = () => (isCustomer() ? useAuth.getState().session?.user.id : undefined);

/** Loads the list of whoever is logged in. If that fails, the hearts just stay empty. */
export async function syncWishlist(): Promise<void> {
  useWishlist.setState({ loaded: [], changes: {} });
  const id = customerId();
  if (id === undefined) return;
  try {
    const { data } = await api.get<ProductCardData[]>('/wishlist');
    if (customerId() === id) useWishlist.setState({ loaded: data.map((product) => product.id) });
  } catch {
    // The wishlist page says what went wrong.
  }
}

const setSaved = (productId: number, saved: boolean) =>
  useWishlist.setState(({ changes }) => ({ changes: { ...changes, [productId]: saved } }));

/** For customers only. Shows the change at once, and undoes it if the API refuses. */
export async function setWishlisted(productId: number, saved: boolean): Promise<void> {
  const id = customerId();
  setSaved(productId, saved);
  try {
    if (saved) await api.post('/wishlist', { productId });
    else await api.delete(`/wishlist/${productId}`);
  } catch (error) {
    if (customerId() === id) setSaved(productId, !saved);
    throw error;
  }
}

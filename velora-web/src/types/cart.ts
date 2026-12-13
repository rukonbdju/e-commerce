// What velora-api's cart endpoints return (velora-api/src/modules/cart/cart.service.ts).
import type { Summary } from './storefront';

export interface CartItem {
  id: number;
  variantId: number;
  sku: string;
  product: Summary;
  image: { url: string; altText: string | null } | null;
  size: string;
  color: string;
  price: number;
  salePrice: number | null;
  /** What the customer pays for one. */
  effectivePrice: number;
  quantity: number;
  lineTotal: number;
  /** How many can be bought now; 0 when sold out or withdrawn. */
  available: number;
  /** More in the bag than available. */
  stockWarning: boolean;
}

export interface Cart {
  /** Null for a customer, and for a guest who has no cart yet. */
  cartToken: string | null;
  itemsCount: number;
  /** Without the items that are not available. */
  subtotal: number;
  /** Null when free delivery is off. */
  freeDeliveryThreshold: number | null;
  qualifiesForFreeDelivery: boolean;
  amountToFreeDelivery: number;
  items: CartItem[];
}

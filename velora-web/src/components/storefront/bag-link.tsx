'use client';

import { useCart } from '@/store/cart';
import { IconLink } from './icon-link';

export function BagLink() {
  const count = useCart(({ cart }) => cart?.itemsCount);
  return <IconLink href="/cart" label="Bag" icon="bag" count={count} />;
}

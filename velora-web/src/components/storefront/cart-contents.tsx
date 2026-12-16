'use client';

import Link from 'next/link';
import { useRef } from 'react';
import { Button, buttonClass } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Icon } from '@/components/ui/icons';
import { Skeleton } from '@/components/ui/skeleton';
import { useAction } from '@/hooks/use-api';
import { removeFromCart, setQuantity, syncCart } from '@/lib/cart';
import { formatBDT } from '@/lib/formatters';
import { productHref } from '@/lib/navigation';
import { useCart } from '@/store/cart';
import type { Cart, CartItem } from '@/types/cart';
import { Price } from './price';
import { NoPhoto, ProductImage } from './product-image';

function FreeDelivery({ cart }: { cart: Cart }) {
  const { subtotal, freeDeliveryThreshold, qualifiesForFreeDelivery, amountToFreeDelivery } = cart;
  if (freeDeliveryThreshold === null) return null;
  const percent = qualifiesForFreeDelivery
    ? 100
    : Math.min(100, (subtotal / freeDeliveryThreshold) * 100);
  return (
    <div className="mb-4 rounded bg-subtle p-4">
      <p aria-live="polite" className="flex items-center gap-2 body-sm font-medium">
        <Icon name="truck" className="size-4 text-gold-text" />
        {qualifiesForFreeDelivery
          ? 'Your order has free delivery.'
          : `Add ${formatBDT(amountToFreeDelivery)} more for Free Delivery`}
      </p>
      <div aria-hidden className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-line">
        <div
          className={`h-full transition-[width] ${qualifiesForFreeDelivery ? 'bg-success' : 'bg-gold-dark'}`}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}

function StepButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      // Not `disabled`, which would drop keyboard focus.
      aria-disabled={disabled}
      onClick={disabled ? undefined : onClick}
      className="grid size-11 place-items-center text-lg aria-disabled:cursor-not-allowed aria-disabled:opacity-40"
    >
      {children}
    </button>
  );
}

/** Why this much of an item cannot be ordered, or null if it can. */
export function stockMessage({ available, stockWarning }: CartItem): string | null {
  if (!stockWarning) return null;
  return available > 0
    ? `Only ${available} left. Please reduce the quantity.`
    : 'No longer available. Please remove it.';
}

function CartLine({
  item,
  onNavigate,
  onRemoved,
}: {
  item: CartItem;
  onNavigate?: () => void;
  onRemoved: () => void;
}) {
  const { id, variantId, product, image, quantity, available, effectivePrice } = item;
  const addedPrice = useCart(({ addedPrices }) => addedPrices[variantId]);
  const { busy, error, run } = useAction();
  const name = `${product.name}, ${item.color}, ${item.size}`;
  const change = (next: number) => void run(() => setQuantity(id, next));
  const remove = async () => {
    if (!(await run(() => removeFromCart(id)))) onRemoved();
  };
  const alert = stockMessage(item) ?? error?.message;

  return (
    <li className="flex gap-4 py-5" aria-busy={busy}>
      <div className="relative aspect-3/4 w-22 shrink-0 self-start overflow-hidden rounded bg-subtle">
        {!image && <NoPhoto />}
        {image && (
          <ProductImage src={image.url} alt="" fill sizes="88px" className="object-cover" />
        )}
      </div>
      <div className="min-w-0 grow">
        <div className="flex items-start justify-between gap-2">
          <Link
            href={productHref(product.slug)}
            onClick={onNavigate}
            className="body-base leading-snug font-medium hover:text-gold-text"
          >
            {product.name}
          </Link>
          <button
            type="button"
            aria-label={`Remove ${name}`}
            aria-disabled={busy}
            onClick={busy ? undefined : () => void remove()}
            className="-mt-3 -mr-3 grid size-11 shrink-0 place-items-center text-ink-soft hover:text-ink"
          >
            <Icon name="close" className="size-4" />
          </button>
        </div>
        <p className="text-xs text-ink-soft">
          {item.color} · {item.size}
        </p>
        <div className="mt-1">
          <Price price={item.price} salePrice={item.salePrice} />
        </div>
        {addedPrice !== undefined && addedPrice !== effectivePrice && (
          <p className="mt-1 text-xs text-warning-text">
            Price changed: was {formatBDT(addedPrice)} when you added it.
          </p>
        )}
        <div className="mt-2 flex items-center justify-between gap-2">
          <div
            role="group"
            aria-label={`Quantity of ${name}`}
            className="flex items-center rounded-sm border border-line"
          >
            <StepButton
              label="Decrease quantity"
              disabled={busy || quantity <= 1 || available === 0}
              // Goes straight to what is left when there is less than that.
              onClick={() => change(Math.min(quantity - 1, available))}
            >
              −
            </StepButton>
            <span aria-live="polite" className="min-w-6 text-center text-sm tabular-nums">
              {quantity}
            </span>
            <StepButton
              label="Increase quantity"
              disabled={busy || quantity >= available}
              onClick={() => change(quantity + 1)}
            >
              +
            </StepButton>
          </div>
          {available > 0 && <p className="price-sm">{formatBDT(item.lineTotal)}</p>}
        </div>
        {alert && (
          <p role="alert" className="mt-2 text-sm text-danger">
            {alert}
          </p>
        )}
      </div>
    </li>
  );
}

/** The items, or why there are none to show. */
export function CartContents({ onNavigate }: { onNavigate?: () => void }) {
  const { cart, error } = useCart();
  const listRef = useRef<HTMLDivElement>(null);

  if (!cart) {
    if (error) {
      return (
        <div role="alert" className="py-12 text-center">
          <p className="mb-4 text-danger">{error.message}</p>
          <Button variant="secondary" size="md" onClick={() => void syncCart()}>
            Try again
          </Button>
        </div>
      );
    }
    return (
      <div role="status" aria-label="Loading your bag" className="space-y-4">
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
      </div>
    );
  }

  return (
    // Takes the focus when the button that had it is removed.
    <div ref={listRef} tabIndex={-1} className="outline-none">
      {cart.items.length === 0 ? (
        <EmptyState
          icon="bag"
          title="Your bag is empty"
          action={
            <Link
              href="/search"
              onClick={onNavigate}
              className={buttonClass({ variant: 'secondary', size: 'md' })}
            >
              Continue Shopping
            </Link>
          }
        >
          Find something you love.
        </EmptyState>
      ) : (
        <>
          <FreeDelivery cart={cart} />
          <ul aria-label="Items in your bag" className="divide-y divide-line">
            {cart.items.map((item) => (
              <CartLine
                key={item.id}
                item={item}
                onNavigate={onNavigate}
                onRemoved={() => listRef.current?.focus()}
              />
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

/** The subtotal and the way to checkout. Shows nothing for an empty bag. */
export function CartSummary({ onNavigate }: { onNavigate?: () => void }) {
  const cart = useCart((state) => state.cart);
  if (!cart || cart.items.length === 0) return null;
  const blocked = cart.items.some(({ stockWarning }) => stockWarning);
  const label = 'Proceed to COD Checkout';
  return (
    <div>
      <p aria-live="polite" className="flex items-baseline justify-between gap-4">
        <span className="font-medium">Subtotal</span>
        <span className="price-lg">{formatBDT(cart.subtotal)}</span>
      </p>
      <p className="mt-1 text-xs text-ink-soft">
        VAT included. Delivery is calculated at checkout.
      </p>
      {blocked ? (
        <>
          <p className="mt-3 text-sm text-danger">Please fix the items marked above first.</p>
          <Button size="md" disabled className="mt-3 w-full">
            {label}
          </Button>
        </>
      ) : (
        <Link
          href="/checkout"
          onClick={onNavigate}
          className={`${buttonClass({ size: 'md' })} mt-4 w-full`}
        >
          {label}
        </Link>
      )}
    </div>
  );
}

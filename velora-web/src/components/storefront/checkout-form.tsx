'use client';

import Link from 'next/link';
import { useRef, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { SelectField, TextAreaField, TextField } from '@/components/ui/field';
import { Icon } from '@/components/ui/icons';
import { PhoneField } from '@/components/ui/phone-field';
import { useQuery } from '@/hooks/use-api';
import { useQuote } from '@/hooks/use-quote';
import type { ApiError } from '@/lib/api-client';
import type { CheckoutAttempt } from '@/lib/checkout';
import { formatBDT } from '@/lib/formatters';
import { parseBdPhone, PHONE_ERROR } from '@/lib/validators';
import { useAuth } from '@/store/auth';
import type { CartItem } from '@/types/cart';
import type { OrderRequest, SavedAddress } from '@/types/order';
import { AddressFields } from './address-fields';
import { stockMessage } from './cart-contents';
import { CouponField, type AppliedCoupon } from './coupon-field';
import { deliveryPrice, OrderLines, TotalRow } from './order-lines';

type Values = Required<Omit<OrderRequest, 'couponCode' | 'paymentMethod'>>;

const EMPTY: Values = {
  recipientName: '',
  phone: '',
  email: '',
  division: '',
  district: '',
  area: '',
  streetAddress: '',
  postalCode: '',
  customerNote: '',
};

const PLACE_KEYS = ['division', 'district', 'area', 'streetAddress', 'postalCode'] as const;
const ADDRESS_KEYS = ['recipientName', 'phone', ...PLACE_KEYS] as const;

const pick = <K extends keyof Values>(values: Values, keys: readonly K[]) =>
  Object.fromEntries(keys.map((key) => [key, values[key]])) as Pick<Values, K>;

const addressValues = (address: SavedAddress) =>
  pick({ ...EMPTY, ...address, postalCode: address.postalCode ?? '' }, ADDRESS_KEYS);

/** The API rejects empty text, so optional fields are left out instead. */
const optional = (text: string) => text.trim() || undefined;

function useValues(initial?: OrderRequest) {
  const user = useAuth(({ session }) =>
    session?.user.role === 'CUSTOMER' ? session.user : undefined,
  );
  const { data: addresses = [] } = useQuery<SavedAddress[]>(user ? '/account/addresses' : null);
  const [edited, setEdited] = useState<Partial<Values>>({});
  const account = user && {
    recipientName: user.fullName,
    email: user.email,
    phone: user.phone ?? '',
  };
  const preferred = addresses.find(({ isDefault }) => isDefault);
  const values: Values = {
    ...EMPTY,
    // The session and the addresses may arrive after the form.
    ...account,
    ...(preferred && addressValues(preferred)),
    ...initial,
    ...edited,
  };

  function set(changes: Partial<Values>) {
    // Once a part of the place is typed, the default address must not fill in the rest.
    const typesPlace = PLACE_KEYS.some((key) => key in changes);
    const place = typesPlace ? pick(values, PLACE_KEYS) : {};
    setEdited((before) => ({ ...before, ...place, ...changes }));
  }

  const chosen = addresses.find((address) => {
    const saved = addressValues(address);
    return ADDRESS_KEYS.every((key) => saved[key] === values[key]);
  });
  const choose = (id: string) => {
    const address = addresses.find((each) => String(each.id) === id);
    set(address ? addressValues(address) : pick({ ...EMPTY, ...account }, ADDRESS_KEYS));
  };
  return { values, set, isCustomer: user !== undefined, addresses, chosen, choose };
}

function StepHeading({ id, step, children }: { id: string; step: number; children: string }) {
  return (
    <h2 id={id} className="flex items-center gap-3 heading-sm">
      <span className="grid size-7 shrink-0 place-items-center rounded-full bg-ink text-sm text-canvas">
        {step}
      </span>
      {children}
    </h2>
  );
}

export function CheckoutForm({
  items,
  subtotal,
  initial,
  busy,
  error,
  onPlace,
}: {
  items: CartItem[];
  /** Of the bag, shown until the API has calculated the order. */
  subtotal: number;
  /** An order to start from, after the API refused it. */
  initial?: OrderRequest;
  busy: boolean;
  /** Why the last order was refused. */
  error: ApiError | null;
  onPlace: (draft: Pick<CheckoutAttempt, 'request' | 'items' | 'estimatedDays'>) => void;
}) {
  const { values, set, isCustomer, addresses, chosen, choose } = useValues(initial);
  /** Counts choices from the saved addresses, to start the address fields afresh. */
  const [choices, setChoices] = useState(0);
  const [coupon, setCoupon] = useState<AppliedCoupon | null>(
    initial?.couponCode ? { code: initial.couponCode } : null,
  );
  const [phoneError, setPhoneError] = useState<string>();
  const [areaError, setAreaError] = useState<string>();
  const phoneRef = useRef<HTMLInputElement>(null);
  const fields = error?.fields ?? {};

  const { division, district } = values;
  const area = values.area.trim();
  const blocked = items.some(({ stockWarning }) => stockWarning);
  const bag = items
    .map(({ variantId, quantity, effectivePrice }) => [variantId, quantity, effectivePrice])
    .join();
  const { quote, ...quoting } = useQuote(
    division && district && area && !blocked
      ? { division, district, area, couponCode: coupon?.code }
      : null,
    bag,
  );

  const couponProblem = [quoting.error, error].find((e) => e?.code === 'INVALID_COUPON')?.message;
  const quoteProblem = quoting.error?.code === 'INVALID_COUPON' ? undefined : quoting.error;
  const discount = quote?.discountAmount ?? coupon?.discountAmount ?? 0;
  const count = items.reduce((sum, { quantity }) => sum + quantity, 0);

  const checkPhone = () => {
    const valid = parseBdPhone(values.phone) !== undefined;
    setPhoneError(valid ? undefined : PHONE_ERROR);
    return valid;
  };

  function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || blocked) return;
    if (!checkPhone()) {
      phoneRef.current?.focus();
      return;
    }
    setAreaError(area ? undefined : 'Enter your area.');
    if (!area) return;
    if (!quote) {
      if (quoting.error) quoting.retry();
      return;
    }
    onPlace({
      items,
      estimatedDays: quote.deliveryZone.estimatedDays,
      request: {
        recipientName: values.recipientName.trim(),
        phone: values.phone,
        email: optional(values.email),
        division,
        district,
        area,
        streetAddress: values.streetAddress.trim(),
        postalCode: optional(values.postalCode),
        couponCode: coupon?.code,
        customerNote: optional(values.customerNote),
        paymentMethod: 'COD',
      },
    });
  }

  return (
    <form
      onSubmit={submit}
      className="grid gap-5 lg:grid-cols-[3fr_2fr] lg:grid-rows-[auto_1fr] lg:gap-x-8"
    >
      <section
        aria-labelledby="delivery-heading"
        className="min-w-0 space-y-5 rounded border border-line bg-surface p-5 md:p-7"
      >
        <div>
          <StepHeading id="delivery-heading" step={1}>
            Contact and delivery details
          </StepHeading>
          {!isCustomer && (
            <p className="mt-1 body-sm text-ink-soft">
              Have an account?{' '}
              <Link href="/login?next=/checkout" className="text-ink underline underline-offset-4">
                Sign in
              </Link>{' '}
              or continue as a guest.
            </p>
          )}
        </div>
        {addresses.length > 0 && (
          <SelectField
            label="Deliver to"
            size="md"
            options={[
              ...addresses.map(({ id, label, area, streetAddress }) => ({
                value: id,
                label: `${label ?? area}: ${streetAddress}`,
              })),
              { value: '', label: 'Another address' },
            ]}
            value={chosen?.id ?? ''}
            onChange={({ target }) => {
              setPhoneError(undefined);
              setAreaError(undefined);
              setChoices(choices + 1);
              choose(target.value);
            }}
          />
        )}
        <TextField
          label="Full name *"
          size="md"
          required
          maxLength={120}
          autoComplete="name"
          value={values.recipientName}
          error={fields.recipientName}
          onChange={({ target }) => set({ recipientName: target.value })}
        />
        <PhoneField
          ref={phoneRef}
          label="Bangladesh mobile number *"
          required
          value={values.phone}
          error={phoneError ?? fields.phone}
          onBlur={() => values.phone && checkPhone()}
          onValueChange={(phone) => {
            setPhoneError(undefined);
            set({ phone });
          }}
        />
        <TextField
          label="Email (optional)"
          hint="For your order receipt."
          type="email"
          size="md"
          maxLength={191}
          autoComplete="email"
          value={values.email}
          error={fields.email}
          onChange={({ target }) => set({ email: target.value })}
        />
        <AddressFields
          key={choices}
          value={values}
          errors={{ ...fields, area: areaError ?? fields.area }}
          onChange={(place) => {
            setAreaError(undefined);
            set(place);
          }}
        />
        <TextField
          label="Street, house and flat *"
          size="md"
          required
          maxLength={500}
          autoComplete="street-address"
          placeholder="House 14, Road 7/A, Flat 4B"
          value={values.streetAddress}
          error={fields.streetAddress}
          onChange={({ target }) => set({ streetAddress: target.value })}
        />
        <TextField
          label="Postal code (optional)"
          size="md"
          inputMode="numeric"
          maxLength={20}
          autoComplete="postal-code"
          value={values.postalCode}
          error={fields.postalCode}
          onChange={({ target }) => set({ postalCode: target.value })}
        />
        <TextAreaField
          label="Note for delivery (optional)"
          size="md"
          rows={2}
          maxLength={500}
          value={values.customerNote}
          error={fields.customerNote}
          onChange={({ target }) => set({ customerNote: target.value })}
        />
      </section>

      <section
        aria-labelledby="summary-heading"
        className="min-w-0 self-start rounded border border-line bg-surface p-5 md:p-6 lg:sticky lg:top-6 lg:col-start-2 lg:row-span-2 lg:row-start-1"
      >
        <h2 id="summary-heading" className="heading-sm">
          Order summary ({count} {count === 1 ? 'item' : 'items'})
        </h2>
        <OrderLines items={items} note={stockMessage} />
        <div className="border-y border-line py-4">
          <CouponField applied={coupon} problem={couponProblem} onChange={setCoupon} />
        </div>
        <dl aria-live="polite" className="mt-4 space-y-2 body-base">
          <TotalRow label="Subtotal">{formatBDT(quote?.subtotal ?? subtotal)}</TotalRow>
          {discount > 0 && <TotalRow label="Discount">-{formatBDT(discount)}</TotalRow>}
          <TotalRow label={quote ? `Delivery: ${quote.deliveryZone.name}` : 'Delivery'}>
            {quote && deliveryPrice(quote.deliveryCharge)}
            {!quote && (quoting.loading ? 'Calculating...' : area ? '—' : 'Enter your address')}
          </TotalRow>
          <div className="flex items-baseline justify-between gap-4 border-t border-line pt-3">
            <dt className="font-medium">Total payable in cash</dt>
            <dd className="price-lg">{quote ? formatBDT(quote.totalPayable) : '—'}</dd>
          </div>
        </dl>
        <p className="mt-1 text-xs text-ink-soft">
          VAT included.
          {quote?.deliveryZone.estimatedDays &&
            ` Estimated delivery: ${quote.deliveryZone.estimatedDays}.`}
        </p>
        {quoteProblem && (
          <div role="alert" className="mt-3 text-sm">
            <p className="text-danger">{quoteProblem.message}</p>
            <Button variant="link" size="md" onClick={quoting.retry}>
              Calculate again
            </Button>
          </div>
        )}
      </section>

      <section
        aria-labelledby="payment-heading"
        className="min-w-0 space-y-5 rounded border border-line bg-surface p-5 md:p-7"
      >
        <StepHeading id="payment-heading" step={2}>
          Payment method
        </StepHeading>
        <div className="flex gap-4 rounded border border-ink bg-subtle p-4">
          <span aria-hidden className="mt-1 size-4 shrink-0 rounded-full border-5 border-ink" />
          <div>
            <p className="font-medium">Cash on delivery (COD)</p>
            <p className="body-sm text-ink-soft">
              Pay {quote ? formatBDT(quote.totalPayable) : 'the total'} in cash to the courier when
              your parcel arrives.
            </p>
          </div>
          <Icon name="cash" className="ml-auto size-7 text-gold-text" />
        </div>
        {error && error.code !== 'INVALID_COUPON' && (
          <p role="alert" className="text-sm text-danger">
            {error.message}
          </p>
        )}
        {blocked && (
          <p className="text-sm text-danger">
            Please fix the items marked in your order first.{' '}
            <Link href="/cart" className="underline underline-offset-4">
              Edit your bag
            </Link>
          </p>
        )}
        <Button
          type="submit"
          size="md"
          disabled={blocked}
          loading={busy || quoting.loading}
          className="min-h-14! w-full"
        >
          Place COD order{quote && ` — ${formatBDT(quote.totalPayable)}`}
        </Button>
      </section>
    </form>
  );
}

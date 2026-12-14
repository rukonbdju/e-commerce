import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api, ApiError, register } from '@/lib/api-client';
import { syncCart } from '@/lib/cart';
import { setSession } from '@/store/auth';
import { useCart } from '@/store/cart';
import type { Cart, CartItem } from '@/types/cart';
import type { PlacedOrder, SavedAddress } from '@/types/order';
import { CheckoutView } from './checkout-view';
import { OrderConfirmation } from './order-confirmation';

const router = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => router }));
vi.mock('@/lib/api-client', async (original) => ({
  ...(await original<typeof import('@/lib/api-client')>()),
  api: { get: vi.fn(), post: vi.fn() },
  register: vi.fn(),
}));
vi.mock('@/lib/cart', async (original) => ({
  ...(await original<typeof import('@/lib/cart')>()),
  syncCart: vi.fn(async () => {}),
}));

const item = (values: Partial<CartItem> = {}): CartItem => ({
  id: 9,
  variantId: 4,
  sku: 'SKU-4',
  product: { id: 1, name: 'Linen Shirt', slug: 'linen-shirt' },
  image: { url: 'https://ik.imagekit.io/velora/a.jpg', altText: null },
  size: 'M',
  color: 'Black',
  price: 1000,
  salePrice: null,
  effectivePrice: 1000,
  quantity: 2,
  lineTotal: 2000,
  available: 5,
  stockWarning: false,
  ...values,
});

const showCart = (items: CartItem[]) =>
  useCart.setState({ cart: { subtotal: 2000, items } as Cart, error: null });

const dhaka = { division: 'Dhaka', district: 'Dhaka' };
const places = {
  zones: [
    { districts: [{ ...dhaka, area: null }] },
    { districts: ['Savar', 'Dhamrai'].map((area) => ({ ...dhaka, area })) },
  ],
  divisions: [
    { name: 'Dhaka', districts: ['Dhaka', 'Gazipur'] },
    { name: 'Sylhet', districts: ['Sylhet'] },
  ],
};

const placed: PlacedOrder = {
  id: 1,
  orderNumber: 'VLR-20261213-0001',
  status: 'PENDING',
  paymentMethod: 'COD',
  subtotal: 2000,
  discountAmount: 200,
  deliveryCharge: 80,
  totalPayable: 1880,
  createdAt: '2026-12-13T06:00:00.000Z',
};

const refusal = (code: string, message: string, status = 400) =>
  new ApiError(status, code, message);

type Handler = (body: Record<string, string>) => unknown;
let handlers: Record<string, Handler>;
let addresses: SavedAddress[];

const post = vi.mocked(api.post);
const sent = (path: string) => post.mock.calls.filter(([url]) => url === path);

beforeEach(() => {
  vi.clearAllMocks();
  sessionStorage.clear();
  setSession(null);
  showCart([item()]);
  handlers = {
    '/orders/preview': ({ area, couponCode }) => {
      const deliveryCharge = area === 'Savar' ? 100 : 80;
      const discountAmount = couponCode ? 200 : 0;
      return {
        subtotal: 2000,
        discountAmount,
        deliveryCharge,
        totalPayable: 2000 - discountAmount + deliveryCharge,
        deliveryZone: { name: 'Inside Dhaka City', estimatedDays: '1-2 Business Days' },
      };
    },
    '/coupons/validate': () => ({ code: 'WELCOME10', discountAmount: 200 }),
    '/orders': () => placed,
    '/orders/claim': () => ({ orderNumber: placed.orderNumber }),
  };
  addresses = [];
  vi.mocked(api.get).mockImplementation(async (path) => ({
    data: (path === '/account/addresses' ? addresses : places) as never,
  }));
  post.mockImplementation(async (path, body) => ({
    data: handlers[path]!(body as Record<string, string>) as never,
  }));
});

const field = (label: RegExp) => screen.getByLabelText(label);
const type = (label: RegExp, value: string) =>
  fireEvent.change(field(label), { target: { value } });
const placeButton = () => screen.getByRole('button', { name: /place cod order|processing/i });
const total = () => screen.getByText('Total payable in cash').nextElementSibling;

async function chooseDhaka() {
  await screen.findByRole('option', { name: 'Sylhet' });
  type(/division/i, 'Dhaka');
  type(/district/i, 'Dhaka');
}

async function fillAddress() {
  await chooseDhaka();
  await userEvent.selectOptions(field(/area \/ thana/i), 'Another area in Dhaka');
  type(/area name/i, 'Dhanmondi ');
}

async function fill() {
  type(/full name/i, 'Farhana Rahman');
  type(/mobile number/i, '+880 1712-345678');
  type(/street/i, 'House 14');
  await fillAddress();
  await waitFor(() => expect(total()).toHaveTextContent('৳2,080'));
}

describe('checkout', () => {
  it('places the order and opens its confirmation', async () => {
    render(<CheckoutView />);
    await fill();
    expect(placeButton()).toHaveTextContent('Place COD order — ৳2,080');
    const button = placeButton();
    fireEvent.click(button);
    fireEvent.click(button);
    await waitFor(() =>
      expect(router.replace).toHaveBeenCalledWith('/order-confirmation/VLR-20261213-0001'),
    );
    expect(sent('/orders')).toHaveLength(1);
    const [, body, headers] = sent('/orders')[0]!;
    // Like the request: without the fields that were left empty.
    expect(JSON.parse(JSON.stringify(body))).toEqual({
      recipientName: 'Farhana Rahman',
      phone: '01712345678',
      ...dhaka,
      area: 'Dhanmondi',
      streetAddress: 'House 14',
      paymentMethod: 'COD',
    });
    expect(headers).toHaveProperty('Idempotency-Key');

    act(() => showCart([])); // the order took the items
    expect(screen.getByText('Linen Shirt')).toBeInTheDocument();
  });

  it('offers cash on delivery only', async () => {
    render(<CheckoutView />);
    await chooseDhaka();
    expect(screen.getByText('Cash on delivery (COD)')).toBeInTheDocument();
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
    expect(document.body).not.toHaveTextContent(/bkash|nagad|visa|credit card/i);
  });

  it('checks the phone number when leaving the field and when ordering', async () => {
    render(<CheckoutView />);
    await fill();
    type(/mobile number/i, '01112345678');
    expect(screen.queryByText(/such as 01712345678/)).not.toBeInTheDocument();
    fireEvent.blur(field(/mobile number/i));
    expect(screen.getByText(/such as 01712345678/)).toBeInTheDocument();
    fireEvent.click(placeButton());
    expect(field(/mobile number/i)).toHaveFocus();
    expect(sent('/orders')).toHaveLength(0);
  });

  it('marks the required fields, and refuses an area of only spaces', async () => {
    render(<CheckoutView />);
    await chooseDhaka();
    for (const label of [/full name/i, /mobile/i, /division/i, /district/i, /area/i, /street/i]) {
      expect(field(label)).toBeRequired();
    }
    expect(field(/email/i)).not.toBeRequired();
    await fill();
    type(/area name/i, '  ');
    fireEvent.click(placeButton());
    expect(screen.getByText('Enter your area.')).toBeInTheDocument();
    expect(sent('/orders')).toHaveLength(0);
  });

  it('offers the areas with their own charge, and quotes for them', async () => {
    render(<CheckoutView />);
    await chooseDhaka();
    const area = () => field(/area \/ thana/i);
    const names = within(area()).getAllByRole('option');
    expect(names.map(({ textContent }) => textContent)).toEqual([
      'Choose an area',
      'Another area in Dhaka',
      'Dhamrai',
      'Savar',
    ]);
    fireEvent.change(area(), { target: { value: 'Savar' } });
    await waitFor(() => expect(total()).toHaveTextContent('৳2,100'));
    expect(screen.queryByLabelText(/area name/i)).not.toBeInTheDocument();

    type(/district/i, 'Gazipur'); // has no such areas
    expect(area()).toHaveProperty('tagName', 'INPUT');
    expect(area()).toHaveValue('');
    expect(total()).toHaveTextContent('—');
  });

  it('keeps the text field open while the typed name matches a listed area', async () => {
    render(<CheckoutView />);
    await fillAddress();
    type(/area name/i, 'Savar');
    type(/area name/i, 'Savar Cantonment');
    expect(field(/area name/i)).toHaveValue('Savar Cantonment');
  });

  it('can load the divisions again', async () => {
    vi.mocked(api.get).mockRejectedValueOnce(refusal('NETWORK', 'Could not reach the server.', 0));
    render(<CheckoutView />);
    await userEvent.click(await screen.findByRole('button', { name: 'Load divisions again' }));
    expect(await screen.findByRole('option', { name: 'Sylhet' })).toBeInTheDocument();
  });

  it('applies a coupon before the address is known, and removes it', async () => {
    render(<CheckoutView />);
    await userEvent.type(field(/coupon code/i), 'welcome10{Enter}');
    expect(await screen.findByText('WELCOME10 applied')).toBeInTheDocument();
    expect(sent('/orders')).toHaveLength(0);
    expect(screen.getByText('-৳200')).toBeInTheDocument();

    await fillAddress();
    await waitFor(() => expect(total()).toHaveTextContent('৳1,880'));
    await userEvent.click(screen.getByRole('button', { name: 'Remove coupon WELCOME10' }));
    await waitFor(() => expect(total()).toHaveTextContent('৳2,080'));
    expect(screen.queryByText('-৳200')).not.toBeInTheDocument();
  });

  it('says why a coupon is refused', async () => {
    handlers['/coupons/validate'] = () => {
      throw refusal('INVALID_COUPON', 'Coupon expired');
    };
    render(<CheckoutView />);
    await userEvent.type(field(/coupon code/i), 'OLD');
    await userEvent.click(screen.getByRole('button', { name: /apply/i }));
    expect(await screen.findByText('Coupon expired')).toBeInTheDocument();
  });

  it('explains a coupon that stopped working', async () => {
    render(<CheckoutView />);
    await userEvent.type(field(/coupon code/i), 'WELCOME10{Enter}');
    await screen.findByText('WELCOME10 applied');
    const { '/orders/preview': preview } = handlers;
    handlers['/orders/preview'] = (body) => {
      if (body.couponCode) throw refusal('INVALID_COUPON', 'Coupon usage limit reached');
      return preview!(body);
    };
    await fillAddress();
    expect(await screen.findByText(/Coupon usage limit reached/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /remove coupon/i }));
    await waitFor(() => expect(total()).toHaveTextContent('৳2,080'));
  });

  it('explains the cash limit, and calculates again on request', async () => {
    const { '/orders/preview': preview } = handlers;
    handlers['/orders/preview'] = () => {
      throw refusal('COD_CAP_EXCEEDED', 'An order can have at most 10 items.');
    };
    render(<CheckoutView />);
    await fillAddress();
    expect(await screen.findByText('An order can have at most 10 items.')).toBeInTheDocument();
    handlers['/orders/preview'] = preview!;
    await userEvent.click(screen.getByRole('button', { name: 'Calculate again' }));
    await waitFor(() => expect(total()).toHaveTextContent('৳2,080'));
  });

  it('keeps the form after a refusal, and points to the bag for missing stock', async () => {
    handlers['/orders'] = () => {
      throw refusal('INSUFFICIENT_STOCK', 'Some items are no longer available.', 409);
    };
    render(<CheckoutView />);
    await fill();
    fireEvent.click(placeButton());
    expect(await screen.findByText('Some items are no longer available.')).toBeInTheDocument();
    expect(field(/full name/i)).toHaveValue('Farhana Rahman');
    expect(syncCart).toHaveBeenCalled();

    act(() => showCart([item({ available: 1, stockWarning: true })]));
    expect(screen.getByText('Only 1 left. Please reduce the quantity.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Edit your bag' })).toHaveAttribute('href', '/cart');
    expect(placeButton()).toBeDisabled();
  });

  it('asks again with the same key after a lost answer, even with an empty bag', async () => {
    handlers['/orders'] = () => {
      throw refusal('NETWORK', 'Could not reach the server.', 0);
    };
    const { unmount } = render(<CheckoutView />);
    await fill();
    fireEvent.click(placeButton());
    expect(await screen.findByText('We could not confirm your order')).toBeInTheDocument();

    unmount(); // a reload
    showCart([]);
    handlers['/orders'] = () => placed;
    render(<CheckoutView />);
    await userEvent.click(screen.getByRole('button', { name: /try again/i }));
    await waitFor(() => expect(router.replace).toHaveBeenCalled());
    const [first, second] = sent('/orders');
    expect(second).toEqual(first);
  });

  it('returns to the filled in form when the retry is refused', async () => {
    handlers['/orders'] = () => {
      throw refusal('NETWORK', 'Could not reach the server.', 0);
    };
    render(<CheckoutView />);
    await fill();
    fireEvent.click(placeButton());
    await screen.findByText('We could not confirm your order');
    handlers['/orders'] = () => {
      throw refusal('PHONE_BLACKLISTED', 'We cannot accept orders from this number.', 403);
    };
    await userEvent.click(screen.getByRole('button', { name: /try again/i }));
    expect(await screen.findByText(/cannot accept orders/)).toBeInTheDocument();
    expect(field(/full name/i)).toHaveValue('Farhana Rahman');
    await waitFor(() => expect(field(/area name/i)).toHaveValue('Dhanmondi'));
  });

  it('fills in the details of a customer', async () => {
    setSession({
      accessToken: 'jwt',
      user: {
        id: 1,
        fullName: 'Rahim Uddin',
        email: 'rahim@example.com',
        phone: '01812345678',
        role: 'CUSTOMER',
      },
    });
    render(<CheckoutView />);
    await chooseDhaka();
    expect(field(/full name/i)).toHaveValue('Rahim Uddin');
    expect(field(/mobile/i)).toHaveValue('01812345678');
    expect(screen.queryByRole('link', { name: 'Sign in' })).not.toBeInTheDocument();
  });

  describe('with saved addresses', () => {
    const home: SavedAddress = {
      id: 5,
      label: 'Home',
      recipientName: 'Farhana Rahman',
      phone: '01712345678',
      ...dhaka,
      area: 'Savar',
      streetAddress: 'House 14',
      postalCode: '1209',
      isDefault: true,
    };
    const office = {
      ...home,
      id: 6,
      label: null,
      area: 'Banani',
      streetAddress: 'Road 11',
      postalCode: null,
      isDefault: false,
    };

    beforeEach(() => {
      addresses = [home, office];
      const user = { fullName: 'Rahim Uddin', email: 'rahim@example.com', phone: '01812345678' };
      setSession({ accessToken: 'jwt', user: { ...user, id: 1, role: 'CUSTOMER' } });
    });

    const deliverTo = () => screen.findByLabelText('Deliver to');

    it('starts with the default one and orders with it', async () => {
      render(<CheckoutView />);
      expect(await deliverTo()).toHaveValue('5');
      expect(field(/full name/i)).toHaveValue('Farhana Rahman');
      expect(field(/email/i)).toHaveValue('rahim@example.com');
      await waitFor(() => expect(placeButton()).toHaveTextContent('৳'));
      fireEvent.click(placeButton());
      await waitFor(() => expect(sent('/orders')).toHaveLength(1));
      expect(sent('/orders')[0]![1]).toMatchObject({
        recipientName: 'Farhana Rahman',
        phone: '01712345678',
        area: 'Savar',
        streetAddress: 'House 14',
        postalCode: '1209',
      });
    });

    it('switches to another one, or to a new address', async () => {
      render(<CheckoutView />);
      fireEvent.change(await deliverTo(), { target: { value: '6' } });
      expect(field(/street/i)).toHaveValue('Road 11');
      expect(field(/postal/i)).toHaveValue('');
      await waitFor(() => expect(field(/area name/i)).toHaveValue('Banani'));

      fireEvent.change(await deliverTo(), { target: { value: '' } });
      expect(field(/full name/i)).toHaveValue('Rahim Uddin');
      expect(field(/street/i)).toHaveValue('');
      expect(await deliverTo()).toHaveValue('');
    });

    it('says when the typed address is no longer a saved one', async () => {
      render(<CheckoutView />);
      await deliverTo();
      type(/street/i, 'House 15');
      expect(await deliverTo()).toHaveValue('');
      expect(field(/postal/i)).toHaveValue('1209');
    });

    it('does not mix a typed address with the default one', async () => {
      let arrive = () => {};
      vi.mocked(api.get).mockImplementation(async (path) => {
        if (path !== '/account/addresses') return { data: places as never };
        await new Promise<void>((resolve) => (arrive = resolve));
        return { data: addresses as never };
      });
      render(<CheckoutView />);
      type(/street/i, 'Village road');
      await act(async () => arrive());
      expect(await deliverTo()).toHaveValue('');
      expect(field(/street/i)).toHaveValue('Village road');
      expect(field(/postal/i)).toHaveValue('');
    });
  });

  it('shows an empty bag', () => {
    showCart([]);
    render(<CheckoutView />);
    expect(screen.getByText('Your bag is empty')).toBeInTheDocument();
  });
});

describe('order confirmation', () => {
  const receipt = (values: object = {}) =>
    sessionStorage.setItem(
      'velora-checkout',
      JSON.stringify({
        key: 'key-1',
        guest: true,
        items: [item()],
        estimatedDays: '1-2 Business Days',
        request: {
          recipientName: 'Farhana Rahman',
          phone: '01712345678',
          ...dhaka,
          area: 'Dhanmondi',
          streetAddress: 'House 14',
          paymentMethod: 'COD',
        },
        order: placed,
        ...values,
      }),
    );
  const show = () => render(<OrderConfirmation orderNumber={placed.orderNumber} />);

  async function createAccount() {
    await userEvent.type(screen.getByLabelText('Email'), 'farhana@example.com');
    await userEvent.type(screen.getByLabelText('Password'), 'secret123');
    await userEvent.click(screen.getByRole('button', { name: /create account/i }));
  }

  it('shows the receipt', async () => {
    receipt();
    show();
    expect(screen.getByText(placed.orderNumber)).toBeInTheDocument();
    expect(screen.getByText('M · Black × 2')).toBeInTheDocument();
    expect(total()).toHaveTextContent('৳1,880');
    expect(screen.getByText('1-2 Business Days')).toBeInTheDocument();
    expect(screen.getByText(/House 14/)).toBeInTheDocument();
    const user = userEvent.setup(); // has a clipboard
    await user.click(screen.getByRole('button', { name: 'Copy order number' }));
    expect(await navigator.clipboard.readText()).toBe(placed.orderNumber);
  });

  it('has nothing to show for another order, or one that was not confirmed', () => {
    receipt({ order: undefined });
    show();
    expect(screen.getByText("We can't show this order here")).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Track order' })).toHaveAttribute(
      'href',
      '/track-order',
    );
  });

  it('creates an account and puts the order in it', async () => {
    receipt();
    show();
    await createAccount();
    expect(register).toHaveBeenCalledWith({
      fullName: 'Farhana Rahman',
      phone: '01712345678',
      email: 'farhana@example.com',
      password: 'secret123',
    });
    expect(post).toHaveBeenCalledWith('/orders/claim', undefined, { 'Idempotency-Key': 'key-1' });
    expect(await screen.findByText(/now in your account/)).toBeInTheDocument();
  });

  it('suggests to sign in when the email has an account', async () => {
    vi.mocked(register).mockRejectedValueOnce(refusal('EMAIL_TAKEN', 'Already exists.', 409));
    receipt();
    show();
    await createAccount();
    expect(await screen.findByRole('alert')).toHaveTextContent('Already exists.');
    expect(screen.getByRole('link', { name: 'Sign in' })).toBeInTheDocument();
  });

  it('offers no account to a customer', () => {
    receipt({ guest: false });
    show();
    expect(screen.queryByText('Save your details?')).not.toBeInTheDocument();
  });
});

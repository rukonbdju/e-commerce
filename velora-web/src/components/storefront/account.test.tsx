import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  api,
  ApiError,
  changePassword,
  login,
  logout,
  register,
  restoreSession,
} from '@/lib/api-client';
import { setSession, useAuth, type Session } from '@/store/auth';
import type { CustomerOrder, SavedAddress, TrackedOrder } from '@/types/order';
import { AccountOrder } from './account-order';
import { AccountOrders } from './account-orders';
import { AccountShell } from './account-shell';
import { AddressBook } from './address-book';
import { ForgotPasswordForm, ResetPasswordForm } from './password-forms';
import { ProfileForms } from './profile-forms';
import { LoginForm } from './login-form';
import { RegisterForm } from './register-form';
import { TrackOrder } from './track-order';

const router = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock('next/navigation', () => ({
  useRouter: () => router,
  usePathname: () => '/account/orders',
}));
vi.mock('@/lib/api-client', async (original) => ({
  ...(await original<typeof import('@/lib/api-client')>()),
  api: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
  login: vi.fn(),
  logout: vi.fn(),
  register: vi.fn(),
  restoreSession: vi.fn(),
  changePassword: vi.fn(),
}));

const session = (role: 'ADMIN' | 'CUSTOMER' = 'CUSTOMER'): Session => ({
  accessToken: 'jwt',
  user: {
    id: 1,
    fullName: 'Farhana Rahman',
    email: 'farhana@example.com',
    phone: '01712345678',
    role,
  },
});

const tracked: TrackedOrder = {
  orderNumber: 'VLR-20261213-0001',
  status: 'PENDING',
  paymentMethod: 'COD',
  subtotal: 2000,
  discountAmount: 0,
  deliveryCharge: 80,
  totalPayable: 2080,
  courierName: null,
  trackingCode: null,
  estimatedDays: '1-2 days',
  createdAt: '2026-12-13T06:00:00.000Z',
  items: [
    {
      id: 3,
      productNameSnapshot: 'Linen Shirt',
      sizeSnapshot: 'M',
      colorSnapshot: 'Black',
      imageUrlSnapshot: null,
      unitPrice: 1000,
      quantity: 2,
      lineTotal: 2000,
    },
  ],
  timeline: [{ status: 'PENDING', createdAt: '2026-12-13T06:00:00.000Z' }],
};

const home: SavedAddress = {
  id: 5,
  label: 'Home',
  recipientName: 'Farhana Rahman',
  phone: '01712345678',
  division: 'Dhaka',
  district: 'Dhaka',
  area: 'Dhanmondi',
  streetAddress: 'House 14',
  postalCode: null,
  isDefault: true,
};

const order: CustomerOrder = { ...tracked, id: 9, customerNote: 'Ring twice', address: home };

const places = {
  zones: [],
  divisions: [{ name: 'Dhaka', districts: ['Dhaka', 'Gazipur'] }],
};

let answers: Record<string, unknown>;

beforeEach(() => {
  vi.resetAllMocks();
  sessionStorage.clear();
  localStorage.clear();
  useAuth.setState({ session: null, signedOut: false });
  answers = { '/delivery-zones': places };
  vi.mocked(api.get).mockImplementation(async (path) => {
    const key = path.split('?')[0]!;
    if (!(key in answers)) throw new ApiError(404, 'ORDER_NOT_FOUND', 'Not found');
    return {
      data: answers[key] as never,
      meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
    };
  });
});

const type = (label: string | RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const click = (name: string | RegExp) => userEvent.click(screen.getByRole('button', { name }));

describe('login', () => {
  it('logs in and goes on to the next page', async () => {
    vi.mocked(login).mockImplementation(async () => {
      setSession(session());
      return session();
    });
    render(<LoginForm next="/checkout" />);
    expect(screen.getByRole('link', { name: /guest/i })).toHaveAttribute('href', '/checkout');
    expect(screen.getByRole('link', { name: /create an account/i })).toHaveAttribute(
      'href',
      '/register?next=%2Fcheckout',
    );
    type('Email', 'farhana@example.com');
    type('Password', 'secret123');
    await click('Sign in');
    expect(login).toHaveBeenCalledWith('farhana@example.com', 'secret123');
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/checkout'));
  });

  it('sends the store owner to the admin area', async () => {
    setSession(session('ADMIN'));
    render(<LoginForm next="/account" />);
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/admin'));
  });

  it('says why it failed, and offers guests the shop instead of an account page', async () => {
    vi.mocked(login).mockRejectedValue(new ApiError(401, 'X', 'Invalid email or password'));
    render(<LoginForm next="/account/orders" />);
    type('Email', 'a@b.co');
    type('Password', 'x');
    await click('Sign in');
    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
    expect(screen.getByRole('link', { name: /guest/i })).toHaveAttribute('href', '/');
    expect(router.replace).not.toHaveBeenCalled();
  });
});

describe('register', () => {
  it('checks the phone and password before sending', async () => {
    render(<RegisterForm next="/account" />);
    type('Full name', ' Farhana ');
    type('Email', 'farhana@example.com');
    type(/mobile/i, '123');
    type('Password', 'short');
    await click('Create account');
    expect(screen.getByText(/such as 01712345678/)).toBeInTheDocument();
    expect(register).not.toHaveBeenCalled();

    type(/mobile/i, '+8801712345678');
    await click('Create account');
    expect(register).not.toHaveBeenCalled();
    expect(screen.getByText('A letter').closest('li')).toHaveTextContent('done');
    expect(screen.getByText('A number').closest('li')).not.toHaveTextContent('done');

    type('Password', 'secret123');
    await click('Create account');
    expect(register).toHaveBeenCalledWith({
      fullName: 'Farhana',
      email: 'farhana@example.com',
      phone: '01712345678',
      password: 'secret123',
    });
  });
});

describe('password reset', () => {
  it('gives the same answer whether the account exists or not', async () => {
    const message = 'If an account exists, a reset link has been sent';
    vi.mocked(api.post).mockResolvedValue({ data: { message } as never });
    render(<ForgotPasswordForm />);
    type('Email', 'farhana@example.com');
    await click(/send/i);
    expect(api.post).toHaveBeenCalledWith('/auth/forgot-password', {
      email: 'farhana@example.com',
    });
    expect(await screen.findByRole('status')).toHaveTextContent(message);
  });

  it('sets a new password with the link', async () => {
    vi.mocked(api.post).mockResolvedValue({ data: {} as never });
    render(<ResetPasswordForm token="tok" />);
    type('New password', 'secret123');
    await click(/change password/i);
    expect(api.post).toHaveBeenCalledWith('/auth/reset-password', {
      token: 'tok',
      password: 'secret123',
    });
    expect(await screen.findByRole('link', { name: 'Sign in' })).toBeInTheDocument();
  });

  it('offers a new link when this one is incomplete or expired', async () => {
    const { unmount } = render(<ResetPasswordForm />);
    expect(screen.getByRole('link', { name: /new link/i })).toBeInTheDocument();
    unmount();
    vi.mocked(api.post).mockRejectedValue(
      new ApiError(400, 'INVALID_RESET_TOKEN', 'This reset link is invalid or has expired.'),
    );
    render(<ResetPasswordForm token="old" />);
    type('New password', 'secret123');
    await click(/change password/i);
    expect(await screen.findByRole('alert')).toHaveTextContent('has expired');
    expect(screen.getByRole('link', { name: /new link/i })).toBeInTheDocument();
  });
});

describe('tracking an order', () => {
  async function track() {
    type(/order number/i, ' vlr-20261213-0001 ');
    type(/mobile/i, '01712345678');
    await click('Track order');
  }

  it('shows the progress, courier and items', async () => {
    const shipped: TrackedOrder = {
      ...tracked,
      status: 'SHIPPED',
      courierName: 'Steadfast',
      trackingCode: 'SF-1',
      timeline: (['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED'] as const).map((status) => ({
        status,
        createdAt: tracked.createdAt,
      })),
    };
    vi.mocked(api.post).mockResolvedValue({ data: shipped as never });
    render(<TrackOrder />);
    await track();
    expect(api.post).toHaveBeenCalledWith('/orders/track', {
      orderNumber: 'vlr-20261213-0001',
      phone: '01712345678',
    });
    const steps = within(await screen.findByRole('list', { name: 'Progress' }));
    expect(steps.getAllByRole('listitem').map((step) => step.textContent)).toEqual([
      expect.stringContaining('Pending'),
      expect.stringContaining('Confirmed'),
      expect.stringContaining('Processing'),
      expect.stringContaining('Shipped'),
      expect.stringContaining('Delivered'),
    ]);
    expect(steps.getAllByRole('listitem')[3]).toHaveAttribute('aria-current', 'step');
    expect(screen.getByText(/Steadfast/)).toBeInTheDocument();
    expect(screen.getByText(/SF-1/)).toBeInTheDocument();
    expect(screen.getByText('Linen Shirt')).toBeInTheDocument();
    expect(screen.getByText('৳2,080')).toBeInTheDocument();
  });

  it('ends at the last status of a cancelled order', async () => {
    const cancelled: TrackedOrder = {
      ...tracked,
      status: 'CANCELLED',
      timeline: [...tracked.timeline, { status: 'CANCELLED', createdAt: tracked.createdAt }],
    };
    vi.mocked(api.post).mockResolvedValue({ data: cancelled as never });
    render(<TrackOrder />);
    await track();
    const steps = within(await screen.findByRole('list', { name: 'Progress' }));
    expect(steps.getAllByRole('listitem')).toHaveLength(2);
    expect(steps.getByText('Cancelled')).toBeInTheDocument();
    expect(screen.queryByText(/payable/i)).not.toBeInTheDocument();
  });

  it('explains a mismatch, and hides the order found before', async () => {
    vi.mocked(api.post).mockResolvedValueOnce({ data: tracked as never });
    render(<TrackOrder />);
    await track();
    await screen.findByText('Linen Shirt');
    vi.mocked(api.post).mockRejectedValueOnce(
      new ApiError(404, 'ORDER_NOT_FOUND', 'We could not find this order.'),
    );
    await track();
    expect(await screen.findByRole('alert')).toHaveTextContent(/number and phone/i);
    expect(screen.queryByText('Linen Shirt')).not.toBeInTheDocument();
  });

  it('checks the phone before using up a try', async () => {
    render(<TrackOrder />);
    type(/order number/i, 'VLR-1');
    type(/mobile/i, '123');
    await click('Track order');
    expect(api.post).not.toHaveBeenCalled();
    expect(screen.getByText(/such as 01712345678/)).toBeInTheDocument();
  });

  it('fills in the order that this tab just placed', () => {
    const attempt = { request: { phone: '01712345678' }, order: { orderNumber: 'VLR-7' } };
    sessionStorage.setItem('velora-checkout', JSON.stringify(attempt));
    render(<TrackOrder />);
    expect(screen.getByLabelText(/order number/i)).toHaveValue('VLR-7');
    expect(screen.getByLabelText(/mobile/i)).toHaveValue('01712345678');
  });
});

describe('the account area', () => {
  const show = () => render(<AccountShell>private</AccountShell>);

  it('restores the session first', async () => {
    vi.mocked(restoreSession).mockImplementation(() => new Promise(() => {}));
    show();
    expect(screen.queryByText('private')).not.toBeInTheDocument();
    act(() => setSession(session()));
    expect(await screen.findByText('private')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Orders' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Overview' })).not.toHaveAttribute('aria-current');
  });

  it('asks visitors and the admin to log in', async () => {
    vi.mocked(restoreSession).mockImplementation(async () => setSession(null));
    show();
    await waitFor(() =>
      expect(router.replace).toHaveBeenCalledWith('/login?next=%2Faccount%2Forders'),
    );
    expect(screen.queryByText('private')).not.toBeInTheDocument();
  });

  it('offers another try when the API is away', async () => {
    vi.mocked(restoreSession).mockRejectedValue(new ApiError(0, 'NETWORK', 'No connection'));
    show();
    expect(await screen.findByRole('alert')).toHaveTextContent('No connection');
    expect(router.replace).not.toHaveBeenCalled();
    await click('Try again');
    expect(restoreSession).toHaveBeenCalledTimes(2);
  });

  it('logs out', async () => {
    setSession(session());
    show();
    await click('Log out');
    expect(logout).toHaveBeenCalled();
  });
});

describe('orders', () => {
  it('lists them', async () => {
    const { id, orderNumber, status, totalPayable, createdAt } = order;
    answers['/orders'] = [{ id, orderNumber, status, totalPayable, createdAt, itemsCount: 2 }];
    render(<AccountOrders />);
    const link = await screen.findByRole('link', { name: /VLR-20261213-0001/ });
    expect(link).toHaveAttribute('href', '/account/orders/9');
    expect(screen.getByText('Pending')).toBeInTheDocument();
    expect(screen.getByText('৳2,080')).toBeInTheDocument();
  });

  it('invites new customers to shop', async () => {
    answers['/orders'] = [];
    render(<AccountOrders />);
    expect(await screen.findByText('No orders yet')).toBeInTheDocument();
  });

  it('cancels a pending order after asking', async () => {
    answers['/orders/9'] = order;
    vi.mocked(api.post).mockImplementation(async () => {
      answers['/orders/9'] = { ...order, status: 'CANCELLED' };
      return { data: {} as never };
    });
    render(<AccountOrder id="9" />);
    expect(await screen.findByText(/House 14/)).toBeInTheDocument();
    expect(screen.getByText(/Ring twice/)).toBeInTheDocument();
    await click('Cancel order');
    expect(api.post).not.toHaveBeenCalled();
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: /yes, cancel/i }),
    );
    expect(api.post).toHaveBeenCalledWith('/orders/9/cancel', undefined);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Cancel order' })).not.toBeInTheDocument(),
    );
  });

  it('says so when the store confirmed the order meanwhile', async () => {
    answers['/orders/9'] = order;
    vi.mocked(api.post).mockImplementation(async () => {
      answers['/orders/9'] = { ...order, status: 'CONFIRMED' };
      throw new ApiError(400, 'CANCELLATION_NOT_ALLOWED', 'This order can no longer be cancelled.');
    });
    render(<AccountOrder id="9" />);
    await screen.findByText(/House 14/);
    await click('Cancel order');
    await click(/yes, cancel/i);
    expect(await screen.findByRole('alert')).toHaveTextContent('no longer be cancelled');
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: /yes, cancel/i })).not.toBeInTheDocument(),
    );
  });

  it('cannot cancel an order that is confirmed', async () => {
    answers['/orders/9'] = { ...order, status: 'CONFIRMED' };
    render(<AccountOrder id="9" />);
    await screen.findByText(/House 14/);
    expect(screen.queryByRole('button', { name: 'Cancel order' })).not.toBeInTheDocument();
  });

  it('says when there is no such order', async () => {
    render(<AccountOrder id="77" />);
    expect(await screen.findByText('We could not find this order')).toBeInTheDocument();
  });
});

describe('saved addresses', () => {
  it('adds one', async () => {
    answers['/account/addresses'] = [];
    setSession(session());
    vi.mocked(api.post).mockResolvedValue({ data: home as never });
    render(<AddressBook />);
    await screen.findByText('No saved addresses');
    await click('Add address');
    const dialog = within(screen.getByRole('dialog'));
    expect(dialog.getByLabelText(/full name/i)).toHaveValue('Farhana Rahman');
    await waitFor(() => expect(dialog.getByLabelText(/division/i)).toBeEnabled());
    type(/division/i, 'Dhaka');
    type(/district/i, 'Gazipur');
    type(/area/i, 'Tongi');
    type(/street/i, 'House 1');
    await userEvent.click(dialog.getByRole('button', { name: 'Save address' }));
    expect(api.post).toHaveBeenCalledWith('/account/addresses', {
      label: null,
      recipientName: 'Farhana Rahman',
      phone: '01712345678',
      division: 'Dhaka',
      district: 'Gazipur',
      area: 'Tongi',
      streetAddress: 'House 1',
      postalCode: null,
      isDefault: false,
    });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('edits, sets the default and deletes after asking', async () => {
    const office = { ...home, id: 6, label: 'Office', isDefault: false };
    answers['/account/addresses'] = [home, office];
    vi.mocked(api.patch).mockResolvedValue({ data: {} as never });
    vi.mocked(api.delete).mockResolvedValue({ data: {} as never });
    render(<AddressBook />);
    await screen.findByText('Office');
    expect(screen.getAllByRole('button', { name: /make .* the default/i })).toHaveLength(1);
    await click('Make Office the default');
    expect(api.patch).toHaveBeenCalledWith('/account/addresses/6', { isDefault: true });

    await click('Edit Home');
    type(/street/i, 'House 15');
    await click('Save address');
    expect(api.patch).toHaveBeenLastCalledWith(
      '/account/addresses/5',
      expect.objectContaining({ streetAddress: 'House 15', area: 'Dhanmondi' }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    await click('Delete Office');
    expect(api.delete).not.toHaveBeenCalled();
    await click('Delete address');
    expect(api.delete).toHaveBeenCalledWith('/account/addresses/6');
  });
});

describe('profile', () => {
  beforeEach(() => setSession(session()));

  it('saves the name and phone, also in the session', async () => {
    const user = { ...session().user, fullName: 'Farhana R' };
    vi.mocked(api.patch).mockResolvedValue({ data: user as never });
    render(<ProfileForms />);
    type('Full name', 'Farhana R');
    await click('Save changes');
    expect(api.patch).toHaveBeenCalledWith('/account/profile', {
      fullName: 'Farhana R',
      phone: '01712345678',
    });
    await waitFor(() => expect(useAuth.getState().session).toEqual({ accessToken: 'jwt', user }));
  });

  it('changes the password, and empties the fields', async () => {
    vi.mocked(changePassword).mockRejectedValueOnce(
      new ApiError(400, 'WRONG_PASSWORD', 'Wrong', { currentPassword: 'Not correct' }),
    );
    render(<ProfileForms />);
    type('Current password', 'old-pass-1');
    type('New password', 'new-pass-2');
    await click('Change password');
    expect(await screen.findByText('Not correct')).toBeInTheDocument();
    await click('Change password');
    expect(changePassword).toHaveBeenLastCalledWith({
      currentPassword: 'old-pass-1',
      password: 'new-pass-2',
    });
    await waitFor(() => expect(screen.getByLabelText('New password')).toHaveValue(''));
  });
});

import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import OrdersPage from '@/app/admin/(dashboard)/orders/page';
import SettingsPage from '@/app/admin/(dashboard)/settings/page';
import { api, ApiError } from '@/lib/api-client';
import type { AdminOrder, OrderListItem } from '@/types/order';
import type { AdminSettings } from '@/types/storefront';
import { OrderDetails } from './order-details';

const params = vi.hoisted(() => ({ current: '' }));
import { confirmAction } from '@/store/confirm';

vi.mock('@/store/confirm', () => ({ confirmAction: vi.fn() }));
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(params.current),
}));
vi.mock('@/lib/api-client', async (importActual) => ({
  ...(await importActual<typeof import('@/lib/api-client')>()),
  api: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));

const address = {
  recipientName: 'Farhana Rahman',
  phone: '01712345678',
  division: 'Dhaka',
  district: 'Dhaka',
  area: 'Dhanmondi',
  streetAddress: 'House 14, Road 7/A',
  postalCode: '1209',
};

const order: AdminOrder = {
  id: 9,
  orderNumber: 'VLR-20261211-0001',
  status: 'PENDING',
  paymentMethod: 'COD',
  subtotal: 4700,
  discountAmount: 470,
  deliveryCharge: 0,
  totalPayable: 4230,
  createdAt: '2026-12-11T07:10:00.000Z',
  guestEmail: null,
  couponCodeSnapshot: 'WELCOME10',
  customerNote: 'Call first',
  courierName: null,
  trackingCode: null,
  isCashCollected: false,
  cashCollectedAmount: null,
  cashCollectedAt: null,
  user: null,
  deliveryZone: { id: 1, name: 'Inside Dhaka City', estimatedDays: null },
  items: [
    {
      id: 1,
      productNameSnapshot: 'Air Runner',
      skuSnapshot: 'AR-30',
      sizeSnapshot: 'EU 30',
      colorSnapshot: 'Black',
      imageUrlSnapshot: null,
      unitPrice: 2350,
      quantity: 2,
      lineTotal: 4700,
    },
  ],
  address,
  history: [
    {
      id: 1,
      fromStatus: null,
      toStatus: 'PENDING',
      note: null,
      createdAt: '2026-12-11T07:10:00.000Z',
      changedByUser: null,
    },
  ],
  nextStatuses: ['CONFIRMED', 'CANCELLED'],
  blacklistedPhone: null,
  store: {
    storeName: 'VELORA',
    logoUrl: null,
    supportEmail: 'help@example.com',
    supportPhone: '01812345678',
    storeAddress: null,
  },
};

const delivered: AdminOrder = { ...order, status: 'DELIVERED', nextStatuses: ['RETURNED'] };

beforeEach(() => {
  vi.resetAllMocks();
  vi.restoreAllMocks();
  params.current = '';
  vi.mocked(api.patch).mockResolvedValue({ data: {} as never });
});

describe('order list', () => {
  const row: OrderListItem = {
    id: 9,
    orderNumber: order.orderNumber,
    status: 'DELIVERED',
    totalPayable: 4230,
    itemsCount: 2,
    createdAt: order.createdAt,
    isCashCollected: false,
    cashCollectedAmount: null,
    address,
  };

  it('filters by what the URL says and links to the orders', async () => {
    params.current = 'status=CANCELLED,RETURNED,FAILED_DELIVERY&q=017&cashCollected=false';
    vi.mocked(api.get).mockResolvedValue({ data: [row] as never });
    render(<OrdersPage />);
    const link = await screen.findByRole('link', { name: order.orderNumber });
    expect(link).toHaveAttribute('href', '/admin/orders/9');
    expect(within(link.closest('tr')!).getByText('Not collected')).toBeInTheDocument();
    expect(screen.getByRole('tab', { selected: true })).toHaveTextContent('Cancelled / Returned');
    const query = new URLSearchParams(vi.mocked(api.get).mock.calls[0]![0].split('?')[1]);
    expect(Object.fromEntries(query)).toMatchObject({
      status: 'CANCELLED,RETURNED,FAILED_DELIVERY',
      q: '017',
      cashCollected: 'false',
    });
  });
});

describe('order details', () => {
  const show = (value: AdminOrder = order) => {
    const onChanged = vi.fn();
    render(<OrderDetails order={value} onChanged={onChanged} />);
    return { user: userEvent.setup(), onChanged };
  };

  it('offers only the next statuses and sends only what was filled in', async () => {
    const { user, onChanged } = show();
    const select = screen.getByLabelText('New status');
    expect(
      within(select)
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual(['Confirmed', 'Cancelled']);
    await user.type(screen.getByLabelText(/Internal note/), ' Verified by phone ');
    await user.click(screen.getByRole('button', { name: 'Update status' }));
    expect(api.patch).toHaveBeenCalledWith('/admin/orders/9/status', {
      status: 'CONFIRMED',
      note: 'Verified by phone',
    });
    await waitFor(() => expect(onChanged).toHaveBeenCalled());
  });

  it('asks before cancelling', async () => {
    vi.mocked(confirmAction).mockResolvedValue(false);
    const { user } = show();
    await user.selectOptions(screen.getByLabelText('New status'), 'CANCELLED');
    await user.click(screen.getByRole('button', { name: 'Update status' }));
    expect(api.patch).not.toHaveBeenCalled();
    vi.mocked(confirmAction).mockResolvedValue(true);
    await user.click(screen.getByRole('button', { name: 'Update status' }));
    expect(api.patch).toHaveBeenCalledWith('/admin/orders/9/status', { status: 'CANCELLED' });
  });

  it('reloads when the order has already moved on, and says why', async () => {
    const message = 'An order cannot go from CANCELLED to CONFIRMED.';
    vi.mocked(api.patch).mockRejectedValue(new ApiError(400, 'INVALID_STATUS_TRANSITION', message));
    const { user, onChanged } = show();
    await user.click(screen.getByRole('button', { name: 'Update status' }));
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(onChanged).toHaveBeenCalled();
  });

  it('closes an order that has no next status', () => {
    show({ ...order, status: 'CANCELLED', nextStatuses: [] });
    expect(screen.getByText('This order is closed.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Update status' })).not.toBeInTheDocument();
  });

  it('records the cash of a delivered order, the full amount by default', async () => {
    const { user, onChanged } = show(delivered);
    await user.click(screen.getByRole('button', { name: 'Mark cash collected' }));
    expect(api.patch).toHaveBeenCalledWith('/admin/orders/9/cash-collection', {
      isCashCollected: true,
      cashCollectedAmount: 4230,
    });
    await waitFor(() => expect(onChanged).toHaveBeenCalled());
  });

  it('takes no cash before delivery', () => {
    show();
    expect(screen.queryByRole('button', { name: 'Mark cash collected' })).not.toBeInTheDocument();
  });

  it('prints an invoice with everything the courier needs', async () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => {});
    const { user } = show();
    await user.click(screen.getByRole('button', { name: 'Print invoice' }));
    expect(print).toHaveBeenCalled();
    const invoice = screen.getByRole('article', { name: 'Invoice', hidden: true });
    for (const text of [
      order.orderNumber,
      address.phone,
      'House 14, Road 7/A, Dhanmondi, Dhaka 1209, Dhaka',
      'EU 30, Black, SKU AR-30',
      'Note: Call first',
      'CASH ON DELIVERY — AMOUNT DUE: ৳4,230',
    ]) {
      expect(invoice).toHaveTextContent(text);
    }
  });

  it('prints what was paid once the cash is in', () => {
    show({ ...delivered, isCashCollected: true, cashCollectedAmount: 4230 });
    const invoice = screen.getByRole('article', { name: 'Invoice', hidden: true });
    expect(invoice).toHaveTextContent('PAID: ৳4,230');
    expect(invoice).not.toHaveTextContent('AMOUNT DUE');
  });
});

describe('settings page', () => {
  const settings: AdminSettings = {
    storeName: 'VELORA',
    tagline: 'Style for Every Generation.',
    logoUrl: null,
    orderPrefix: 'VLR',
    supportEmail: 'help@example.com',
    supportPhone: '01712345678',
    storeAddress: null,
    maxCodAmount: 25000,
    maxCodItems: 10,
    freeDeliveryThreshold: 3000,
  };

  it('saves numbers as numbers and cleared fields as null', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: settings as never });
    const user = userEvent.setup();
    render(<SettingsPage />);
    const limit = await screen.findByLabelText('Highest order total (৳)');
    await user.clear(limit);
    expect(screen.getByRole('button', { name: 'Save settings' })).toBeDisabled();
    await user.type(limit, '30000');
    await user.clear(screen.getByLabelText('Free delivery from (৳)'));
    await user.click(screen.getByRole('button', { name: 'Save settings' }));
    expect(api.patch).toHaveBeenCalledWith('/admin/settings', {
      ...settings,
      maxCodAmount: 30000,
      freeDeliveryThreshold: null,
    });
  });
});

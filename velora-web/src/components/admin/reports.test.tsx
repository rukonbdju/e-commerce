import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import DashboardPage from '@/app/admin/(dashboard)/page';
import ReportsPage from '@/app/admin/(dashboard)/reports/page';
import { api, ApiError, download } from '@/lib/api-client';
import { saveFile } from '@/lib/save-file';
import { useToasts } from '@/store/toast';
import type { Overview, SalesReport } from '@/types/reports';

const params = vi.hoisted(() => ({ current: '' }));
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(params.current),
}));
vi.mock('@/lib/save-file', () => ({ saveFile: vi.fn() }));
vi.mock('@/lib/api-client', async (importActual) => ({
  ...(await importActual<typeof import('@/lib/api-client')>()),
  api: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
  download: vi.fn(),
}));

beforeEach(() => {
  vi.resetAllMocks();
  params.current = '';
  useToasts.setState({ toasts: [] });
});

describe('dashboard', () => {
  const overview: Overview = {
    todayOrders: 4,
    pendingOrders: 12,
    cashCollectedToday: 9800,
    cashReceivable: 15400,
    productsCount: 31,
    lowStockVariants: 3,
    days: [8, 9, 10, 11, 12, 13, 14].map((day, index) => ({
      day: `2026-12-${String(day).padStart(2, '0')}`,
      orders: index,
    })),
  };
  const order = {
    id: 9,
    orderNumber: 'VLR-20261214-0001',
    status: 'PENDING',
    totalPayable: 4230,
    itemsCount: 2,
    createdAt: '2026-12-14T07:10:00.000Z',
    isCashCollected: false,
    cashCollectedAmount: null,
    address: {
      recipientName: 'Farhana Rahman',
      phone: '01712345678',
      district: 'Dhaka',
      area: 'Dhanmondi',
    },
  };
  const calls = (path: string) =>
    vi.mocked(api.get).mock.calls.filter(([url]) => url.startsWith(path)).length;

  beforeEach(() => {
    vi.mocked(api.get).mockImplementation(async (url) => ({
      data: (url.startsWith('/admin/orders') ? [order] : overview) as never,
    }));
  });

  it('links each figure to what is behind it', async () => {
    render(<DashboardPage />);
    expect(await screen.findByRole('link', { name: /Today's orders\s*4/ })).toHaveAttribute(
      'href',
      '/admin/orders?from=2026-12-14&to=2026-12-14',
    );
    expect(screen.getByRole('link', { name: /Pending confirmations\s*12/ })).toHaveAttribute(
      'href',
      '/admin/orders?status=PENDING',
    );
    expect(screen.getByRole('link', { name: /Low-stock variants\s*3/ })).toHaveAttribute(
      'href',
      '/admin/inventory?lowStockOnly=true',
    );
    expect(screen.getByText('৳9,800')).toBeInTheDocument();
    expect(screen.getByText(/৳15,400 still to collect/)).toBeInTheDocument();
    const volume = screen.getByRole('table', { name: 'Orders in the last 7 days' });
    expect(within(volume).getAllByRole('row')).toHaveLength(7);
    expect(within(volume).getAllByRole('cell').at(-1)).toHaveTextContent('6');
  });

  it('confirms an order in one click and counts again', async () => {
    vi.mocked(api.patch).mockResolvedValue({ data: {} });
    render(<DashboardPage />);
    const name = 'Confirm order VLR-20261214-0001';
    await userEvent.click(await screen.findByRole('button', { name }));
    expect(api.patch).toHaveBeenCalledWith('/admin/orders/9/status', { status: 'CONFIRMED' });
    await waitFor(() => expect(calls('/admin/dashboard/overview')).toBe(2));
    expect(calls('/admin/orders')).toBe(2);
    expect(useToasts.getState().toasts[0]).toMatchObject({ tone: 'success' });
  });

  it('says why an order could not be confirmed', async () => {
    const message = 'An order cannot go from CANCELLED to CONFIRMED.';
    vi.mocked(api.patch).mockRejectedValue(new ApiError(400, 'INVALID_STATUS_TRANSITION', message));
    render(<DashboardPage />);
    await userEvent.click(await screen.findByRole('button', { name: /^Confirm order/ }));
    await waitFor(() => expect(calls('/admin/orders')).toBe(2));
    expect(useToasts.getState().toasts).toMatchObject([{ message, tone: 'error' }]);
  });
});

describe('reports', () => {
  const report: SalesReport = {
    ordersCount: 8,
    statusCounts: {
      PENDING: 1,
      CONFIRMED: 0,
      PROCESSING: 0,
      SHIPPED: 1,
      DELIVERED: 3,
      CANCELLED: 1,
      RETURNED: 1,
      FAILED_DELIVERY: 1,
    },
    grossRevenue: 24000,
    netRevenue: 15000,
    deliveryCharges: 400,
    cashCollected: 9000,
    cashOnReturned: 3000,
    cashReceivable: 5000,
    topProducts: [{ productId: 1, name: 'Air Runner', quantity: 3, sales: 11550 }],
    topCategories: [
      { categoryId: 2, name: 'Sneakers', parentName: 'Footwear', quantity: 3, sales: 11550 },
    ],
  };
  const empty: SalesReport = {
    ...report,
    ordersCount: 0,
    statusCounts: Object.fromEntries(
      Object.keys(report.statusCounts).map((status) => [status, 0]),
    ) as SalesReport['statusCounts'],
    topProducts: [],
    topCategories: [],
  };
  const card = (label: string) => screen.getByText(label).parentElement!;

  beforeEach(() => {
    params.current = 'from=2026-12-01&to=2026-12-10';
    vi.mocked(api.get).mockResolvedValue({ data: report as never });
  });

  it('shows revenue, cash, rates and best sellers for the days in the address', async () => {
    render(<ReportsPage />);
    expect(await screen.findByText('৳24,000')).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith('/admin/reports/sales?from=2026-12-01&to=2026-12-10');
    expect(card('Net revenue')).toHaveTextContent('৳15,000');
    expect(card('COD collected')).toHaveTextContent('৳9,000');
    expect(card('COD receivable')).toHaveTextContent('৳5,000');
    expect(card('Collected on returned orders')).toHaveTextContent('৳3,000');
    expect(card('Cancelled, returned or failed')).toHaveTextContent('37.5%3 orders');
    expect(screen.getByRole('table', { name: 'Top products' })).toHaveTextContent('Air Runner');
    expect(screen.getByRole('table', { name: 'Top categories' })).toHaveTextContent(
      'Footwear › Sneakers',
    );
  });

  it('starts with the last 30 days in Dhaka', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-14T20:00:00Z') });
    params.current = '';
    render(<ReportsPage />);
    expect(await screen.findByText('৳24,000')).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith('/admin/reports/sales?from=2026-11-16&to=2026-12-15');
    vi.useRealTimers();
  });

  it('says so when there were no orders', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: empty as never });
    render(<ReportsPage />);
    expect(await screen.findByText('No orders were placed on these days.')).toBeInTheDocument();
    expect(card('Delivered')).toHaveTextContent('0%');
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('exports the same days', async () => {
    const file = new Blob(['csv']);
    vi.mocked(download).mockResolvedValue(file);
    render(<ReportsPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Export CSV' }));
    const range = { from: '2026-12-01', to: '2026-12-10' };
    expect(download).toHaveBeenCalledWith('/admin/reports/export', range);
    await waitFor(() =>
      expect(saveFile).toHaveBeenCalledWith(file, 'orders_2026-12-01_2026-12-10.csv'),
    );
  });

  it('shows a failed export', async () => {
    vi.mocked(download).mockRejectedValue(
      new ApiError(0, 'NETWORK', 'Could not reach the server.'),
    );
    render(<ReportsPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Export CSV' }));
    expect(await screen.findByText('Could not reach the server.')).toBeInTheDocument();
    expect(saveFile).not.toHaveBeenCalled();
  });
});

import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import CustomersPage from '@/app/admin/(dashboard)/customers/page';
import ReviewsPage from '@/app/admin/(dashboard)/reviews/page';
import { api } from '@/lib/api-client';
import type { BlacklistEntry, Customer } from '@/types/commerce';
import type { AdminReview } from '@/types/review';
import { PhoneBlacklist } from './phone-blacklist';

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

const customer: Customer = {
  id: 4,
  fullName: 'Farhana Rahman',
  email: 'farhana@example.com',
  phone: '01712345678',
  isActive: true,
  createdAt: '2026-12-11T07:10:00.000Z',
  ordersCount: 5,
  deliveredCount: 3,
  failedCount: 1,
  isBlacklisted: true,
};

const entry: BlacklistEntry = {
  id: 2,
  phone: '01900000000',
  reason: 'Refused three parcels',
  createdAt: '2026-12-11T07:10:00.000Z',
};

const review: AdminReview = {
  id: 6,
  rating: 2,
  title: 'Too small',
  comment: 'Runs a size small.',
  status: 'PENDING',
  createdAt: '2026-12-11T07:10:00.000Z',
  product: { id: 1, name: 'Linen Shirt', slug: 'linen-shirt', status: 'ACTIVE' },
  user: { id: 4, fullName: 'Farhana Rahman', email: 'farhana@example.com' },
  order: { id: 9, orderNumber: 'VLR-20261211-0001' },
};

const answer = (data: unknown[]) =>
  vi.mocked(api.get).mockResolvedValue({
    data,
    meta: { page: 1, limit: 20, total: data.length, totalPages: 1 },
  });

beforeEach(() => {
  vi.clearAllMocks();
  params.current = '';
  vi.mocked(confirmAction).mockResolvedValue(true);
  for (const method of [api.post, api.patch, api.delete]) {
    vi.mocked(method).mockResolvedValue({ data: {} });
  }
});

describe('CustomersPage', () => {
  it('lists customers with how their orders went', async () => {
    params.current = 'q=farhana';
    answer([customer]);
    render(<CustomersPage />);
    const link = await screen.findByRole('link', { name: 'Farhana Rahman' });
    expect(link).toHaveAttribute('href', '/admin/customers/4');
    expect(vi.mocked(api.get).mock.calls[0]![0]).toMatch(/^\/admin\/customers\?.*q=farhana/);
    expect(screen.getByText('Blacklisted')).toBeInTheDocument();
  });

  it('adds and removes blacklisted phones', async () => {
    params.current = 'tab=blacklist';
    answer([entry]);
    render(<CustomersPage />);
    expect(await screen.findByText('Refused three parcels')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Blacklist a phone' }));
    const dialog = within(screen.getByRole('dialog', { hidden: true }));
    await userEvent.type(dialog.getByLabelText('Phone'), '01812345678');
    await userEvent.type(dialog.getByLabelText('Reason'), 'Fake orders');
    await userEvent.click(dialog.getByRole('button', { name: 'Save', hidden: true }));
    expect(api.post).toHaveBeenCalledWith('/admin/blacklist', {
      phone: '01812345678',
      reason: 'Fake orders',
    });

    await userEvent.click(screen.getByRole('button', { name: 'Remove 01900000000' }));
    expect(api.delete).toHaveBeenCalledWith('/admin/blacklist/2');
  });
});

describe('PhoneBlacklist', () => {
  it('blocks the phone of an order', async () => {
    const onChanged = vi.fn();
    render(<PhoneBlacklist phone="01712345678" entry={null} onChanged={onChanged} />);
    await userEvent.click(screen.getByRole('button', { name: 'Blacklist phone' }));
    const dialog = within(screen.getByRole('dialog', { hidden: true }));
    expect(dialog.getByLabelText('Phone')).toHaveValue('01712345678');
    await userEvent.type(dialog.getByLabelText('Reason'), 'Fake');
    await userEvent.click(dialog.getByRole('button', { name: 'Save', hidden: true }));
    expect(api.post).toHaveBeenCalledWith('/admin/blacklist', {
      phone: '01712345678',
      reason: 'Fake',
    });
    expect(onChanged).toHaveBeenCalledOnce();
  });

  it('says why a phone is blocked', () => {
    render(<PhoneBlacklist phone="01712345678" entry={{ reason: 'Fake' }} onChanged={vi.fn()} />);
    expect(screen.getByText('Blacklisted')).toBeInTheDocument();
    expect(screen.getByText(/Fake/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Blacklist phone' })).not.toBeInTheDocument();
  });
});

describe('ReviewsPage', () => {
  it('opens with the reviews that wait, and approves one', async () => {
    answer([review]);
    render(<ReviewsPage />);
    expect(await screen.findByText('Runs a size small.')).toBeInTheDocument();
    expect(vi.mocked(api.get).mock.calls[0]![0]).toContain('status=PENDING');
    expect(screen.getByRole('link', { name: 'VLR-20261211-0001' })).toHaveAttribute(
      'href',
      '/admin/orders/9',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Approve' }));
    expect(api.patch).toHaveBeenCalledWith('/admin/reviews/6', { status: 'APPROVED' });
    expect(api.get).toHaveBeenCalledTimes(2);
  });

  it('asks before deleting', async () => {
    params.current = 'status=APPROVED';
    answer([{ ...review, status: 'APPROVED' }]);
    vi.mocked(confirmAction).mockResolvedValueOnce(false);
    render(<ReviewsPage />);
    const button = await screen.findByRole('button', { name: 'Delete' });
    expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument();
    await userEvent.click(button);
    expect(api.delete).not.toHaveBeenCalled();
    await userEvent.click(button);
    expect(api.delete).toHaveBeenCalledWith('/admin/reviews/6');
  });
});

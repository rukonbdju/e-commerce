import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import CouponsPage from '@/app/admin/(dashboard)/coupons/page';
import DeliveryZonesPage from '@/app/admin/(dashboard)/delivery-zones/page';
import { api, ApiError } from '@/lib/api-client';
import type { Coupon, DeliveryZone } from '@/types/commerce';

vi.mock('@/lib/api-client', async (importActual) => ({
  ...(await importActual<typeof import('@/lib/api-client')>()),
  api: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));

const coupon: Coupon = {
  id: 5,
  code: 'WELCOME10',
  discountType: 'PERCENTAGE',
  discountValue: 10,
  minOrderValue: 1500,
  maxDiscountCap: 500,
  maxUses: 100,
  usedCount: 14,
  startsAt: '2026-12-01T00:00:00.000Z',
  expiresAt: '2026-12-31T17:59:00.000Z',
  isActive: true,
};

const zone: DeliveryZone = {
  id: 2,
  name: 'Suburbs',
  chargeBdt: 100,
  estimatedDays: null,
  isDefaultOutside: false,
  isActive: true,
  districts: [
    { division: 'Dhaka', district: 'Dhaka', area: 'Savar' },
    { division: 'Dhaka', district: 'Gazipur', area: null },
  ],
};

const divisions = [
  { name: 'Dhaka', districts: ['Dhaka', 'Gazipur'] },
  { name: 'Sylhet', districts: ['Habiganj', 'Sylhet'] },
];

beforeEach(() => {
  vi.resetAllMocks();
  const responses: Record<string, unknown> = {
    '/admin/coupons': [coupon],
    '/admin/delivery-zones': [zone],
    '/delivery-zones': { zones: [], divisions },
  };
  vi.mocked(api.get).mockImplementation(async (path) => ({ data: responses[path] as never }));
  vi.mocked(api.post).mockResolvedValue({ data: {} as never });
  vi.mocked(api.patch).mockResolvedValue({ data: {} as never });
});

describe('coupons page', () => {
  it('shows the terms and how often a coupon was used', async () => {
    render(<CouponsPage />);
    const row = (await screen.findByText('WELCOME10')).closest('tr')!;
    for (const text of ['10%, up to ৳500', '৳1,500', '14 / 100']) {
      expect(within(row).getByText(text)).toBeInTheDocument();
    }
    expect(within(row).getByText(/Dec 31, 2026.*11:59/)).toBeInTheDocument();
  });

  it('edits dates in Dhaka time and sends them in UTC', async () => {
    const user = userEvent.setup();
    render(<CouponsPage />);
    await user.click(await screen.findByRole('button', { name: 'Edit WELCOME10' }));
    expect(screen.getByLabelText('Starts')).toHaveValue('2026-12-01T06:00');
    const ends = screen.getByLabelText('Ends');
    expect(ends).toHaveValue('2026-12-31T23:59');
    await user.clear(screen.getByLabelText('Usage limit'));
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(api.patch).toHaveBeenCalledWith('/admin/coupons/5', {
      code: 'WELCOME10',
      discountType: 'PERCENTAGE',
      discountValue: 10,
      maxDiscountCap: 500,
      minOrderValue: 1500,
      maxUses: null,
      startsAt: '2026-12-01T00:00:00.000Z',
      expiresAt: '2026-12-31T17:59:00.000Z',
      isActive: true,
    });
  });
});

describe('delivery zones page', () => {
  async function edit() {
    const user = userEvent.setup();
    render(<DeliveryZonesPage />);
    await user.click(await screen.findByRole('button', { name: 'Edit Suburbs' }));
    return user;
  }

  it('adds an area, without saving the rest of the form', async () => {
    const user = await edit();
    await user.selectOptions(await screen.findByLabelText('District'), 'Sylhet');
    await user.type(screen.getByLabelText('Area'), ' Beanibazar {Enter}');
    expect(api.patch).toHaveBeenCalledExactlyOnceWith('/admin/delivery-zones/2', {
      districts: [
        ...zone.districts,
        { division: 'Sylhet', district: 'Sylhet', area: 'Beanibazar' },
      ],
    });
    expect(screen.getByLabelText('Area')).toHaveValue('');
  });

  it('adds a whole district when the area is blank', async () => {
    const user = await edit();
    await user.selectOptions(await screen.findByLabelText('District'), 'Habiganj');
    await user.click(screen.getByRole('button', { name: 'Add to zone' }));
    expect(api.patch).toHaveBeenCalledWith('/admin/delivery-zones/2', {
      districts: [...zone.districts, { division: 'Sylhet', district: 'Habiganj', area: null }],
    });
  });

  it('removes a place, and explains a refusal', async () => {
    const user = await edit();
    vi.mocked(api.patch).mockRejectedValue(new ApiError(409, 'DISTRICT_TAKEN', 'Already taken.'));
    await user.click(await screen.findByRole('button', { name: 'Remove Savar, Dhaka' }));
    expect(api.patch).toHaveBeenCalledWith('/admin/delivery-zones/2', {
      districts: [zone.districts[1]],
    });
    expect(await screen.findByText('Already taken.')).toBeInTheDocument();
  });
});

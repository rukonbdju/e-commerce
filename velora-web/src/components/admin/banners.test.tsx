import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import BannersPage from '@/app/admin/(dashboard)/banners/page';
import { api, uploadFile } from '@/lib/api-client';
import type { AdminBanner } from '@/types/storefront';

vi.mock('@/lib/api-client', async (importActual) => ({
  ...(await importActual<typeof import('@/lib/api-client')>()),
  api: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
  uploadFile: vi.fn(),
}));

const eid: AdminBanner = {
  id: 3,
  name: 'Eid sale',
  link: '/search?onSale=true',
  imageUrl: null,
  mobileImageUrl: null,
  sortOrder: 0,
  isActive: true,
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(uploadFile).mockResolvedValue({ data: {} as never });
});

it('asks for the pictures right after adding a banner', async () => {
  vi.mocked(api.get).mockResolvedValueOnce({ data: [] as never });
  render(<BannersPage />);
  const add = screen.getByRole('button', { name: 'Add banner' });
  await waitFor(() => expect(add).toBeEnabled());
  await userEvent.click(add);
  await userEvent.type(screen.getByLabelText('What the banner says'), eid.name);
  await userEvent.type(screen.getByLabelText('Page it opens'), eid.link);
  vi.mocked(api.post).mockResolvedValue({ data: eid as never });
  vi.mocked(api.get).mockResolvedValue({ data: [eid] as never });
  await userEvent.click(screen.getByRole('button', { name: 'Save' }));
  expect(api.post).toHaveBeenCalledWith('/admin/banners', {
    name: eid.name,
    link: eid.link,
    sortOrder: 0,
    isActive: true,
  });

  const dialog = within(await screen.findByRole('dialog', { name: 'Edit banner' }));
  const file = new File(['x'], 'eid.jpg', { type: 'image/jpeg' });
  await userEvent.upload(dialog.getByLabelText('Add main picture'), file);
  await userEvent.upload(dialog.getByLabelText('Add phone picture'), file);
  expect(vi.mocked(uploadFile).mock.calls.map(([path, field]) => [path, field])).toEqual([
    ['/admin/banners/3/image', 'image'],
    ['/admin/banners/3/mobile-image', 'image'],
  ]);
});

it('points out a banner without a picture', async () => {
  vi.mocked(api.get).mockResolvedValue({ data: [eid] as never });
  render(<BannersPage />);
  expect(await screen.findByText('Missing, so not shown')).toBeInTheDocument();
});

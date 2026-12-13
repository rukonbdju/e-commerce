import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api, ApiError, login, logout, restoreSession, uploadFile } from '@/lib/api-client';
import { setSession, useAuth, type Session } from '@/store/auth';
import type { Color, Product, ProductImage, ProductVariant, Size } from '@/types/catalog';
import { AdjustStockModal } from './adjust-stock-modal';
import { AdminShell } from './admin-shell';
import { ImageUploader } from './image-uploader';
import { LoginForm } from './login-form';
import { ProductEditor } from './product-editor';
import { VariantGenerator } from './variant-generator';

const router = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock('next/navigation', () => ({
  useRouter: () => router,
  usePathname: () => '/admin/products',
}));
vi.mock('@/lib/api-client', async (importActual) => ({
  ...(await importActual<typeof import('@/lib/api-client')>()),
  api: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
  login: vi.fn(),
  logout: vi.fn(),
  restoreSession: vi.fn(),
  uploadFile: vi.fn(),
}));

const session = (role: 'ADMIN' | 'CUSTOMER'): Session => ({
  accessToken: 'token',
  user: { id: 1, fullName: 'Owner', email: 'owner@example.com', phone: null, role },
});

const black = { id: 1, name: 'Black', hexCode: '#000000', isActive: true } as Color;
const sizes = ['EU 30', 'EU 31'].map(
  (name, index) => ({ id: index + 1, name, sizeGroup: 'FOOTWEAR', isActive: true }) as Size,
);
const image = (id: number, sortOrder: number) =>
  ({ id, sortOrder, url: `https://ik.test/${id}.jpg`, isPrimary: id === 1 }) as ProductImage;

const product = {
  id: 7,
  name: 'Air Runner',
  slug: 'air-runner',
  status: 'DRAFT',
  categoryId: 1,
  ageGroupId: 1,
  brandId: null,
  gender: 'UNISEX',
  productType: 'FOOTWEAR',
  basePrice: 3850,
  description: 'Mesh.',
  sizeGuide: null,
  attributes: [],
  images: [] as ProductImage[],
  variants: [] as ProductVariant[],
} as unknown as Product;

beforeEach(() => {
  vi.resetAllMocks();
  useAuth.setState({ session: null, signedOut: false });
  const lists: Record<string, unknown[]> = {
    '/admin/attributes/colors': [black],
    '/admin/attributes/sizes': sizes,
    '/admin/categories': [{ id: 1, parentId: null, name: 'Footwear' }],
    '/admin/attributes/age-groups': [{ id: 1, name: 'Kids' }],
  };
  vi.mocked(api.get).mockImplementation(async (path) => ({ data: (lists[path] ?? []) as never }));
  vi.mocked(api.post).mockResolvedValue({ data: {} as never });
  vi.mocked(api.patch).mockResolvedValue({ data: {} as never });
});

describe('sign-in check', () => {
  const show = () => render(<AdminShell>secret</AdminShell>);

  it('restores the session and shows the page to an admin', async () => {
    vi.mocked(restoreSession).mockImplementation(async () => {
      await Promise.resolve();
      setSession(session('ADMIN'));
    });
    show();
    expect(screen.queryByText('secret')).not.toBeInTheDocument();
    expect(await screen.findByText('secret')).toBeInTheDocument();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it.each([
    ['a visitor', null],
    ['a customer', session('CUSTOMER')],
  ])('sends %s to the login page', async (_who, found) => {
    vi.mocked(restoreSession).mockImplementation(async () => setSession(found));
    show();
    await waitFor(() =>
      expect(router.replace).toHaveBeenCalledWith(expect.stringMatching(/^\/admin\/login\?next=/)),
    );
    expect(screen.queryByText('secret')).not.toBeInTheDocument();
  });

  it('offers another try when the API is busy, without logging out', async () => {
    vi.mocked(restoreSession).mockRejectedValueOnce(new ApiError(429, 'RATE_LIMITED', 'Too many'));
    show();
    await userEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(restoreSession).toHaveBeenCalledTimes(2);
    expect(router.replace).not.toHaveBeenCalled();
  });
});

describe('login', () => {
  async function submit() {
    render(<LoginForm next="/admin/inventory" />);
    await userEvent.type(screen.getByLabelText('Email'), 'owner@example.com');
    await userEvent.type(screen.getByLabelText('Password'), 'secret');
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));
  }
  const loginAs = (role: 'ADMIN' | 'CUSTOMER') =>
    vi.mocked(login).mockImplementation(async () => {
      setSession(session(role));
      return session(role);
    });

  it('takes an admin back to where they were going', async () => {
    loginAs('ADMIN');
    await submit();
    expect(login).toHaveBeenCalledWith('owner@example.com', 'secret');
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/admin/inventory'));
  });

  it('refuses and logs out a customer', async () => {
    loginAs('CUSTOMER');
    await submit();
    expect(await screen.findByRole('alert')).toHaveTextContent('cannot use the admin area');
    expect(logout).toHaveBeenCalled();
    expect(router.replace).not.toHaveBeenCalled();
  });
});

describe('stock adjustment', () => {
  const onSaved = vi.fn();
  beforeEach(() => {
    render(
      <AdjustStockModal
        variant={{ id: 3, sku: 'AR-30', stockQuantity: 2 }}
        onClose={() => {}}
        onSaved={onSaved}
      />,
    );
  });
  const type = async (change: string) => {
    const input = screen.getByLabelText('Change');
    await userEvent.clear(input);
    await userEvent.type(input, change);
  };
  const button = () => screen.getByRole('button', { name: 'Adjust' });

  it('needs a whole change that leaves stock at 0 or more, and a reason (TC-ADM-04)', async () => {
    await userEvent.selectOptions(screen.getByLabelText('Reason'), 'Damaged');
    for (const [change, message] of [
      ['-5', 'Only 2 in stock.'],
      ['0', 'Enter a whole number other than 0.'],
      ['1.5', 'Enter a whole number other than 0.'],
    ] as const) {
      await type(change);
      expect(screen.getByText(message)).toBeInTheDocument();
      expect(button()).toBeDisabled();
    }
    await type('-2');
    expect(screen.getByText('New stock: 0')).toBeInTheDocument();
    expect(button()).toBeEnabled();
    await userEvent.selectOptions(screen.getByLabelText('Reason'), 'Choose a reason');
    expect(button()).toBeDisabled();
  });

  it('sends the change and stays open when it fails', async () => {
    vi.mocked(api.post).mockRejectedValueOnce(new ApiError(400, 'X', 'Only 1 in stock.'));
    await type('-2');
    await userEvent.selectOptions(screen.getByLabelText('Reason'), 'Damaged');
    await userEvent.click(button());
    expect(await screen.findByRole('alert')).toHaveTextContent('Only 1 in stock.');
    expect(onSaved).not.toHaveBeenCalled();
    await userEvent.click(button());
    expect(api.post).toHaveBeenLastCalledWith('/admin/inventory/adjust', {
      variantId: 3,
      changeAmount: -2,
      reason: 'MANUAL_DAMAGED',
      note: null,
    });
    await waitFor(() => expect(onSaved).toHaveBeenCalledOnce());
  });
});

describe('variant generator', () => {
  const onSaved = vi.fn();
  async function generate() {
    render(<VariantGenerator product={product} onSaved={onSaved} />);
    for (const name of ['Black', 'EU 30', 'EU 31']) {
      await userEvent.click(await screen.findByLabelText(name));
    }
    await userEvent.click(screen.getByRole('button', { name: 'Generate 2 variants' }));
  }

  it('saves each row and keeps the ones that fail', async () => {
    await generate();
    vi.mocked(api.post).mockRejectedValueOnce(
      new ApiError(409, 'DUPLICATE_SKU', 'Taken', { sku: 'This SKU is already in use.' }),
    );
    const stock = screen.getByLabelText('Opening stock of Black / EU 31');
    await userEvent.clear(stock);
    await userEvent.type(stock, '12');
    await userEvent.click(screen.getByRole('button', { name: 'Save 2 new' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('This SKU is already in use.');
    expect(screen.getByLabelText('SKU of Black / EU 30')).toBeInTheDocument();
    expect(screen.queryByLabelText('SKU of Black / EU 31')).not.toBeInTheDocument();
    expect(api.post).toHaveBeenLastCalledWith('/admin/products/7/variants', {
      colorId: 1,
      sizeId: 2,
      sku: 'AR7-BLACK-EU31',
      price: 3850,
      salePrice: null,
      weightGrams: null,
      stockQuantity: 12,
    });
    expect(onSaved).toHaveBeenCalledOnce();
  });

  it('stops at the rate limit and keeps the remaining rows', async () => {
    await generate();
    vi.mocked(api.post).mockRejectedValue(new ApiError(429, 'RATE_LIMITED', 'Too many requests.'));
    await userEvent.click(screen.getByRole('button', { name: 'Save 2 new' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Too many requests.');
    expect(api.post).toHaveBeenCalledOnce();
    expect(screen.getByRole('button', { name: 'Save 2 new' })).toBeEnabled();
    expect(onSaved).not.toHaveBeenCalled();
  });
});

describe('image uploader', () => {
  const onChanged = vi.fn();
  const show = async (images: ProductImage[] = []) => {
    render(<ImageUploader product={{ ...product, images }} onChanged={onChanged} />);
    await act(async () => {}); // colors
  };
  const file = (name: string, type = 'image/jpeg') => new File(['x'], name, { type });

  it('uploads one file per request and reports only the bad ones', async () => {
    await show();
    vi.mocked(uploadFile)
      .mockRejectedValueOnce(new ApiError(502, 'MEDIA_UNAVAILABLE', 'The image service failed.'))
      .mockResolvedValue({ data: [] as never });
    const files = [file('a.jpg'), file('b.gif', 'image/gif'), file('c.jpg')];
    await userEvent
      .setup({ applyAccept: false })
      .upload(screen.getByLabelText('Add images'), files);

    await waitFor(() => expect(onChanged).toHaveBeenCalledOnce());
    expect(vi.mocked(uploadFile).mock.calls.map(([, , { name }]) => name)).toEqual([
      'a.jpg',
      'c.jpg',
    ]);
    const alerts = screen.getAllByRole('alert').map(({ textContent }) => textContent);
    expect(alerts).toEqual(['The image service failed.', expect.stringContaining('Only JPG')]);
    expect(screen.queryByText('c.jpg')).not.toBeInTheDocument();
  });

  it('reorders with buttons, sending only what changed', async () => {
    await show([image(1, 0), image(2, 1), image(3, 2)]);
    expect(screen.getByRole('button', { name: 'Move image 1 earlier' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Move image 3 earlier' }));
    await waitFor(() => expect(onChanged).toHaveBeenCalledOnce());
    expect(vi.mocked(api.patch).mock.calls).toEqual([
      ['/admin/products/7/images/3', { sortOrder: 1 }],
      ['/admin/products/7/images/2', { sortOrder: 2 }],
    ]);
  });

  it('makes another image primary', async () => {
    await show([image(1, 0), image(2, 1)]);
    expect(screen.getByRole('button', { name: 'Make image 1 primary' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Make image 2 primary' }));
    expect(api.patch).toHaveBeenCalledWith('/admin/products/7/images/2', { isPrimary: true });
  });
});

describe('product editor', () => {
  it('creates a draft without a brand, then opens it (TC-PRD-01)', async () => {
    render(<ProductEditor product={null} />);
    expect(screen.getByRole('tab', { name: 'Variants' })).toBeDisabled();
    await userEvent.type(screen.getByLabelText('Name'), 'Romper');
    await userEvent.selectOptions(await screen.findByLabelText('Category'), 'Footwear');
    await userEvent.type(screen.getByLabelText(/Base price/), '1250.5');
    vi.mocked(api.post).mockResolvedValueOnce({ data: { ...product, id: 9 } as never });
    await userEvent.click(screen.getByRole('button', { name: 'Create draft' }));

    expect(api.post).toHaveBeenCalledWith(
      '/admin/products',
      expect.objectContaining({
        name: 'Romper',
        slug: undefined,
        categoryId: 1,
        ageGroupId: null,
        brandId: null,
        basePrice: 1250.5,
        sizeGuide: null,
      }),
    );
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/admin/products/9'));
  });

  it('edits the size guide as a table', async () => {
    render(<ProductEditor product={product} />);
    await userEvent.click(screen.getByRole('tab', { name: 'Size guide' }));
    await userEvent.click(screen.getByRole('button', { name: 'Add size guide' }));
    await userEvent.click(screen.getByRole('button', { name: 'Remove column Length (in)' }));
    await userEvent.type(screen.getByLabelText('Size, row 1'), 'M');
    await userEvent.type(screen.getByLabelText('Chest (in), row 1'), '38');
    await userEvent.click(screen.getByRole('button', { name: 'Add row' })); // stays empty
    vi.mocked(api.patch).mockResolvedValueOnce({ data: product as never });
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(vi.mocked(api.patch).mock.calls[0]![1]).toMatchObject({
      sizeGuide: { columns: ['Size', 'Chest (in)'], rows: [['M', '38']] },
    });
  });

  it('opens the tab of a rejected field and shows the message there', async () => {
    render(<ProductEditor product={product} />);
    await userEvent.type(screen.getByLabelText('Name'), '!');
    vi.mocked(api.patch).mockRejectedValueOnce(
      new ApiError(400, 'VALIDATION_ERROR', 'Please check.', { description: 'This is empty' }),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    const tab = await screen.findByRole('tab', { name: 'Description and attributes' });
    await waitFor(() => expect(tab).toHaveAttribute('aria-selected', 'true'));
    const panel = screen.getByRole('tabpanel', { name: 'Description and attributes' });
    expect(within(panel).getByText('This is empty')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Unsaved changes');
  });
});

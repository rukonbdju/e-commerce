import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api, ApiError } from '@/lib/api-client';
import { addToCart } from '@/lib/cart';
import { useCart } from '@/store/cart';
import { useToasts } from '@/store/toast';
import type { ProductDetail, StorefrontVariant } from '@/types/storefront';
import { ProductView } from './product-view';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/lib/api-client', async (original) => ({
  ...(await original<typeof import('@/lib/api-client')>()),
  api: { get: vi.fn() },
}));

vi.mock('@/lib/cart', () => ({ addToCart: vi.fn(async () => {}), isCustomer: () => false }));

const BLACK = { id: 1, name: 'Black', hexCode: '#1A1A1A' };
const NAVY = { id: 2, name: 'Navy', hexCode: '#1F2A44' };
const M = { id: 1, name: 'M', sizeGroup: 'ADULT_APPAREL', sortOrder: 2 } as const;
const L = { id: 2, name: 'L', sizeGroup: 'ADULT_APPAREL', sortOrder: 3 } as const;

const variant = (
  id: number,
  color: typeof BLACK,
  size: StorefrontVariant['size'],
  price: number,
  stockQuantity: number,
): StorefrontVariant => ({
  id,
  sku: `SKU-${id}`,
  color,
  size,
  price,
  salePrice: null,
  effectivePrice: price,
  stockQuantity,
  inStock: stockQuantity > 0,
});

const product = {
  id: 1,
  name: 'Linen Shirt',
  slug: 'linen-shirt',
  sizeGuide: { columns: ['Size', 'Chest'], rows: [['M', '100 cm']] },
  averageRating: 0,
  reviewCount: 0,
  images: [],
  // As in TC-PRD-06, plus Navy M. The larger size comes first to check the sorting.
  variants: [
    variant(3, NAVY, L, 1350, 0),
    variant(4, NAVY, M, 1300, 20),
    variant(1, BLACK, M, 1200, 5),
  ],
} as unknown as ProductDetail;

const live = (variants: StorefrontVariant[]) =>
  vi.mocked(api.get).mockResolvedValue({ data: { ...product, variants } });

const choose = (name: string) => userEvent.click(screen.getByRole('button', { name }));
const addButtons = (name: RegExp) => screen.getAllByRole('button', { name });

beforeEach(() => {
  live(product.variants);
});

describe('ProductView', () => {
  it('updates the price, SKU and stock with the color and size (TC-PRD-06)', async () => {
    render(<ProductView product={product} />);
    await choose('Select color Black');
    await choose('Select size M');
    expect(screen.getByText('৳1,200')).toBeInTheDocument();
    expect(screen.getByText('SKU: SKU-1')).toBeInTheDocument();
    expect(screen.getByText('In Stock — Only 5 left')).toBeInTheDocument();

    await choose('Select color Navy');
    expect(screen.getByText('৳1,300')).toBeInTheDocument();
    expect(screen.getByText('In Stock')).toBeInTheDocument();
    const large = screen.getByRole('button', { name: 'Size L, not available' });
    expect(large).toHaveAttribute('aria-disabled', 'true');
    await userEvent.click(large);
    expect(screen.getByText('SKU: SKU-4')).toBeInTheDocument();
  });

  it('lists sizes from small to large', () => {
    render(<ProductView product={product} />);
    const sizes = within(screen.getByRole('group', { name: 'Size' })).getAllByRole('button', {
      name: /size [ML]\b/i,
    });
    expect(sizes.map(({ textContent }) => textContent)).toEqual(['M', 'L']);
  });

  it('asks for a size before adding to the bag', async () => {
    render(<ProductView product={product} />);
    await userEvent.click(addButtons(/^add to bag/i)[0]!);
    expect(screen.getAllByText('Please select an available size.')).not.toHaveLength(0);
    await choose('Select size M');
    expect(screen.queryByText('Please select an available size.')).not.toBeInTheDocument();
  });

  it('adds the chosen variant and opens the bag', async () => {
    render(<ProductView product={product} />);
    await choose('Select size M');
    await userEvent.click(addButtons(/^add to bag/i)[0]!);
    expect(addToCart).toHaveBeenCalledWith(
      expect.objectContaining({ id: 4, effectivePrice: 1300 }),
    );
    await waitFor(() => expect(useCart.getState().drawerOpen).toBe(true));
  });

  it('shows a toast when the variant cannot be added', async () => {
    useCart.setState({ drawerOpen: false });
    vi.mocked(addToCart).mockRejectedValueOnce(
      new ApiError(409, 'INSUFFICIENT_STOCK', 'Only 5 in stock.'),
    );
    render(<ProductView product={product} />);
    await choose('Select size M');
    await userEvent.click(addButtons(/^add to bag/i)[0]!);
    await waitFor(() =>
      expect(useToasts.getState().toasts).toMatchObject([
        { message: 'Only 5 in stock.', tone: 'error' },
      ]),
    );
    expect(useCart.getState().drawerOpen).toBe(false);
  });

  it('disables the button when nothing is in stock (TC-PRD-05)', () => {
    const soldOut = product.variants.map((item) => ({ ...item, stockQuantity: 0, inStock: false }));
    live(soldOut);
    render(<ProductView product={{ ...product, variants: soldOut }} />);
    for (const button of addButtons(/^out of stock$/i)) expect(button).toBeDisabled();
    expect(screen.queryByRole('button', { name: /add to bag/i })).not.toBeInTheDocument();
  });

  it('keeps its own stock when the live check fails, unless the product is gone', async () => {
    vi.mocked(api.get)
      .mockReset()
      .mockRejectedValueOnce(new ApiError(0, 'NETWORK', 'Offline'));
    const { unmount } = render(<ProductView product={product} />);
    await waitFor(() => expect(api.get).toHaveBeenCalled());
    expect(addButtons(/^add to bag/i)[0]).toBeEnabled();
    unmount();

    vi.mocked(api.get).mockRejectedValueOnce(new ApiError(404, 'PRODUCT_NOT_FOUND', 'Gone'));
    render(<ProductView product={product} />);
    await waitFor(() => expect(addButtons(/^out of stock$/i)[0]).toBeDisabled());
  });

  it('picks the only size there is', () => {
    const only = [variant(1, BLACK, M, 1200, 5)];
    live(only);
    render(<ProductView product={{ ...product, variants: only }} />);
    expect(screen.getByRole('button', { name: 'Select size M', pressed: true })).toBeVisible();
  });

  it('opens the size guide', async () => {
    render(<ProductView product={product} />);
    await choose('Size guide');
    expect(
      within(screen.getByRole('dialog', { name: 'Size guide' })).getByText('100 cm'),
    ).toBeInTheDocument();
  });

  it('shows the image of the chosen color, and zooms', async () => {
    const image = (id: number, colorId: number) => ({
      id,
      colorId,
      url: `https://ik.imagekit.io/velora/${id}.jpg`,
      altText: `Photo ${id}`,
      isPrimary: id === 1,
    });
    const scrollTo = vi.spyOn(Element.prototype, 'scrollTo');
    const width = vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(400);
    render(
      <ProductView product={{ ...product, images: [image(1, BLACK.id), image(2, NAVY.id)] }} />,
    );
    expect(screen.getByRole('button', { name: 'Select color Black', pressed: true })).toBeVisible();
    await choose('Select color Navy');
    expect(scrollTo).toHaveBeenCalledWith({ left: 400 });
    await choose('Zoom image 2 of 2: Photo 2');
    const dialog = within(screen.getByRole('dialog'));
    expect(dialog.getByRole('img', { name: 'Photo 2' })).toBeInTheDocument();
    width.mockRestore();
  });
});

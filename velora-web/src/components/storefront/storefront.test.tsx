import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { useCart } from '@/store/cart';
import type { Cart } from '@/types/cart';
import type { ProductCardData } from '@/types/storefront';
import { AnnouncementBar } from './announcement-bar';
import { ColorDots, ColorSwatch } from './color-swatch';
import { Header } from './header';
import { ProductCard } from './product-card';
import { WishlistButton } from './wishlist-button';

const product: ProductCardData = {
  id: 1,
  name: 'Air Runner Kids Sneaker',
  slug: 'air-runner',
  category: { id: 2, name: 'Sneakers', slug: 'sneakers' },
  image: {
    id: 3,
    url: 'https://ik.imagekit.io/velora/a.jpg',
    altText: 'Black sneaker',
    colorId: null,
    isPrimary: true,
  },
  hoverImage: null,
  price: 3850,
  salePrice: 3450,
  effectivePrice: 3450,
  colors: [{ id: 1, name: 'Black', hexCode: '#000000' }],
  inStock: true,
  averageRating: 0,
  reviewCount: 0,
};

describe('ProductCard', () => {
  it('links to the product and shows the sale', () => {
    render(<ProductCard product={product} />);
    expect(screen.getByRole('link', { name: product.name })).toHaveAttribute(
      'href',
      '/products/air-runner',
    );
    expect(screen.getByText('Sale -10%')).toBeInTheDocument();
    expect(screen.getByText('৳3,450')).toHaveTextContent('Sale price ৳3,450');
    expect(screen.getByText('৳3,850')).toHaveTextContent('Regular price ৳3,850');
    expect(screen.getByRole('img', { name: 'Black sneaker' })).toBeInTheDocument();
  });

  it('shows only "Sold out" when a product on sale has no stock', () => {
    render(<ProductCard product={{ ...product, inStock: false }} />);
    expect(screen.getByText('Sold out')).toBeInTheDocument();
    expect(screen.queryByText(/^Sale -/)).not.toBeInTheDocument();
  });

  it('shows one price and no badge at full price, and copes without an image', () => {
    render(
      <ProductCard product={{ ...product, salePrice: null, effectivePrice: 3850, image: null }} />,
    );
    expect(screen.getByText('৳3,850')).toBeInTheDocument();
    expect(screen.queryByText(/sale/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('img', { name: 'Black sneaker' })).not.toBeInTheDocument();
  });
});

describe('colors', () => {
  it('shows four dots and counts the rest', () => {
    const colors = ['Black', 'Navy', 'White', 'Red', 'Green', 'Blue'].map((name, id) => ({
      id,
      name,
      hexCode: '#000000',
    }));
    render(<ColorDots colors={colors} />);
    const dots = screen.getByRole('img', { name: 'Colors: Black, Navy, White, Red, Green, Blue' });
    expect(dots).toHaveTextContent('+2');
  });

  it('is a labelled toggle button', async () => {
    const onSelect = vi.fn();
    render(<ColorSwatch name="Black" hexCode="#000000" selected onSelect={onSelect} />);
    const swatch = screen.getByRole('button', { name: 'Select color Black', pressed: true });
    await userEvent.click(swatch);
    expect(onSelect).toHaveBeenCalledOnce();
  });
});

it('names the product on the wishlist button', async () => {
  const onToggle = vi.fn();
  render(<WishlistButton productName="Romper" wishlisted={false} onToggle={onToggle} />);
  await userEvent.click(
    screen.getByRole('button', { name: 'Add Romper to wishlist', pressed: false }),
  );
  expect(onToggle).toHaveBeenCalledOnce();
});

describe('AnnouncementBar', () => {
  it('shows the free delivery threshold, or only COD without one', () => {
    const { rerender } = render(<AnnouncementBar freeDeliveryThreshold={3000} />);
    expect(screen.getByText(/Cash on Delivery/)).toHaveTextContent('৳3,000');
    rerender(<AnnouncementBar freeDeliveryThreshold={null} />);
    expect(screen.getByText(/Cash on Delivery/)).not.toHaveTextContent('Free Delivery');
  });
});

describe('Header', () => {
  const links = [{ label: 'Kids', href: '/categories/kids' }];

  it('opens the mobile menu and closes it when a link is followed', async () => {
    render(<Header storeName="VELORA" links={links} />);
    await userEvent.click(screen.getByRole('button', { name: 'Open menu' }));
    const menu = screen.getByRole('dialog', { name: 'Menu' });
    const link = within(menu).getByRole('link', { name: 'Kids' });
    link.addEventListener('click', (event) => event.preventDefault());
    await userEvent.click(link);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('counts the items in the bag', () => {
    const setCount = (itemsCount: number) =>
      act(() => useCart.setState({ cart: { itemsCount } as Cart }));
    render(<Header storeName="VELORA" links={links} />);
    expect(screen.getByRole('link', { name: 'Bag' })).toBeInTheDocument();
    setCount(2);
    expect(screen.getByRole('link', { name: 'Bag, 2 items' })).toHaveAttribute('href', '/cart');
    setCount(1);
    expect(screen.getByRole('link', { name: 'Bag, 1 item' })).toBeInTheDocument();
  });
});

describe('mega menu', () => {
  const links = [
    {
      label: 'Kids',
      href: '/categories/kids',
      sections: [
        {
          label: 'Footwear',
          href: '/categories/footwear?ageGroup=kids',
          links: [{ label: 'Sneakers', href: '/categories/sneakers?ageGroup=kids' }],
        },
      ],
    },
  ];

  it('opens with its button, and Escape closes it and gives focus back', async () => {
    render(<Header storeName="VELORA" links={links} />);
    const button = screen.getByRole('button', { name: 'Kids menu', expanded: false });
    expect(screen.queryByRole('link', { name: 'Sneakers' })).not.toBeInTheDocument();
    await userEvent.click(button);
    act(() => screen.getByRole('link', { name: 'Sneakers' }).focus());
    await userEvent.keyboard('{Escape}');
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(button).toHaveFocus();
  });

  it('lists the same links in the mobile menu', async () => {
    render(<Header storeName="VELORA" links={links} />);
    await userEvent.click(screen.getByRole('button', { name: 'Open menu' }));
    const menu = within(screen.getByRole('dialog', { name: 'Menu' }));
    await userEvent.click(menu.getByText('Kids'));
    expect(menu.getByRole('link', { name: 'All Kids' })).toHaveAttribute(
      'href',
      '/categories/kids',
    );
    expect(menu.getByRole('link', { name: 'Sneakers' })).toBeInTheDocument();
  });
});

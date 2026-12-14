import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import { api, ApiError } from '@/lib/api-client';
import { setSession, useAuth } from '@/store/auth';
import type { MyReview, ProductReview } from '@/types/review';
import { ProductReviews } from './product-reviews';

vi.mock('@/lib/api-client', async (original) => ({
  ...(await original<typeof import('@/lib/api-client')>()),
  api: { get: vi.fn(), post: vi.fn() },
}));

const review = (id: number): ProductReview => ({
  id,
  rating: 4,
  title: `Title ${id}`,
  comment: `Comment ${id}`,
  authorName: 'Farhana R.',
  createdAt: '2026-12-13T06:00:00.000Z',
});

const product = { id: 7, slug: 'shirt', averageRating: 4.5, reviewCount: 2 };

const show = (reviews: ProductReview[] = [review(2)], total = reviews.length) =>
  render(<ProductReviews product={product} initial={{ reviews, total }} />);

const logIn = (mine: MyReview) => {
  setSession({
    accessToken: 'jwt',
    user: { id: 1, fullName: 'Rahim', email: 'r@example.com', phone: null, role: 'CUSTOMER' },
  });
  vi.mocked(api.get).mockResolvedValue({ data: mine });
};

beforeEach(() => {
  vi.clearAllMocks();
  useAuth.setState({ session: null, signedOut: false });
});

it('shows the reviews and invites guests to log in', () => {
  show();
  expect(screen.getByText('Comment 2')).toBeInTheDocument();
  expect(screen.getByText(/Farhana R\./)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Log in' })).toHaveAttribute(
    'href',
    '/login?next=%2Fproducts%2Fshirt',
  );
  expect(api.get).not.toHaveBeenCalled();
  expect(screen.queryByRole('button', { name: 'Show more reviews' })).not.toBeInTheDocument();
});

it('loads more reviews, each shown once', async () => {
  show([review(3), review(2)], 3);
  // A new review pushed number 2 to the next page.
  vi.mocked(api.get).mockResolvedValue({
    data: [review(2), review(1)],
    meta: { page: 2, limit: 5, total: 4, totalPages: 1 },
  });
  await userEvent.click(screen.getByRole('button', { name: 'Show more reviews' }));
  expect(await screen.findByText('Comment 1')).toBeInTheDocument();
  expect(screen.getAllByText('Comment 2')).toHaveLength(1);
  expect(screen.queryByRole('button', { name: 'Show more reviews' })).not.toBeInTheDocument();
});

it('says who can write a review', async () => {
  logIn({ canReview: false, review: null });
  show([]);
  expect(await screen.findByText(/once your order .* delivered/)).toBeInTheDocument();
  expect(api.get).toHaveBeenCalledWith('/products/7/reviews/mine');
  expect(screen.queryByRole('button', { name: 'Write a review' })).not.toBeInTheDocument();
});

it('sends a review of a verified buyer', async () => {
  logIn({ canReview: true, review: null });
  vi.mocked(api.post)
    .mockRejectedValueOnce(new ApiError(400, 'VALIDATION_ERROR', 'Please check the form.'))
    .mockResolvedValueOnce({ data: {} });
  show([]);
  await userEvent.click(await screen.findByRole('button', { name: 'Write a review' }));
  const dialog = within(screen.getByRole('dialog', { hidden: true }));
  await userEvent.type(dialog.getByLabelText('Your review'), 'Fits well');
  const submit = dialog.getByRole('button', { name: 'Submit review', hidden: true });
  await userEvent.click(submit);
  expect(dialog.getByText('Choose a rating.')).toBeInTheDocument();
  expect(api.post).not.toHaveBeenCalled();

  await userEvent.click(dialog.getByLabelText('4 stars'));
  await userEvent.click(submit);
  expect(api.post).toHaveBeenCalledWith('/products/7/reviews', {
    rating: 4,
    title: undefined,
    comment: 'Fits well',
  });
  expect(await dialog.findByText('Please check the form.')).toBeInTheDocument();

  logIn({ canReview: false, review: { ...review(9), status: 'PENDING' } });
  await userEvent.click(submit);
  expect(await screen.findByText(/waiting for approval/)).toBeInTheDocument();
  expect(screen.queryByRole('dialog', { hidden: true })).not.toBeInTheDocument();
});

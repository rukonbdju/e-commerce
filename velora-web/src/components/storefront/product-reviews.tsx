'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { FormError } from '@/components/ui/form-error';
import { Rating } from '@/components/ui/rating';
import { useAction } from '@/hooks/use-api';
import { api } from '@/lib/api-client';
import { formatDate } from '@/lib/formatters';
import { REVIEWS_PER_PAGE, type ProductReview } from '@/types/review';
import type { ProductDetail } from '@/types/storefront';
import { WriteReview } from './write-review';

export function ProductReviews({
  product: { id, slug, averageRating, reviewCount },
  initial,
}: {
  product: Pick<ProductDetail, 'id' | 'slug' | 'averageRating' | 'reviewCount'>;
  /** The newest reviews. */
  initial: { reviews: ProductReview[]; total: number };
}) {
  const [more, setMore] = useState<{ reviews: ProductReview[]; page: number; isLast: boolean }>();
  const { busy, error, run } = useAction();

  // Pages shift when a review is approved meanwhile, so the same one can arrive twice.
  const reviews = [
    ...new Map(
      [...initial.reviews, ...(more?.reviews ?? [])].map((review) => [review.id, review]),
    ).values(),
  ];
  const hasMore = more ? !more.isLast : initial.total > initial.reviews.length;

  const loadMore = () =>
    run(async () => {
      const page = (more?.page ?? 1) + 1;
      const { data, meta } = await api.get<ProductReview[]>(`/products/${id}/reviews`, {
        page,
        limit: REVIEWS_PER_PAGE,
      });
      setMore({
        reviews: [...(more?.reviews ?? []), ...data],
        page,
        isLast: page >= (meta?.totalPages ?? 0),
      });
    });

  return (
    <section aria-labelledby="reviews-heading" className="mt-16 border-t border-line pt-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <h2 id="reviews-heading" className="heading-md">
            Customer reviews
          </h2>
          {reviewCount > 0 && <Rating value={averageRating} count={reviewCount} />}
        </div>
        <WriteReview productId={id} slug={slug} />
      </div>
      {reviews.length === 0 ? (
        <p className="mt-6 body-base text-ink-soft">No reviews yet.</p>
      ) : (
        <ul className="mt-6 divide-y divide-line">
          {reviews.map(({ id, rating, title, comment, authorName, createdAt }) => (
            <li key={id} className="max-w-3xl py-5">
              <Rating value={rating} />
              {title && <h3 className="mt-2 font-medium wrap-anywhere">{title}</h3>}
              <p className="mt-1 body-base wrap-anywhere whitespace-pre-line">{comment}</p>
              <p className="mt-2 text-xs text-ink-soft">
                {authorName} · Verified buyer · {formatDate(createdAt)}
              </p>
            </li>
          ))}
        </ul>
      )}
      <FormError error={error} />
      {hasMore && (
        <Button
          variant="secondary"
          size="md"
          loading={busy}
          onClick={() => void loadMore()}
          className="mt-4"
        >
          Show more reviews
        </Button>
      )}
    </section>
  );
}

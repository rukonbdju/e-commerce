'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { TextAreaField, TextField } from '@/components/ui/field';
import { FormError } from '@/components/ui/form-error';
import { Modal } from '@/components/ui/modal';
import { useAction, useQuery } from '@/hooks/use-api';
import { api } from '@/lib/api-client';
import { productHref } from '@/lib/navigation';
import { useAuth } from '@/store/auth';
import type { MyReview, ReviewStatus } from '@/types/review';
import { RatingField } from './rating-field';

const OWN_REVIEW: Record<ReviewStatus, string> = {
  PENDING: 'Thank you! Your review is waiting for approval.',
  APPROVED: 'Thank you for your review.',
  REJECTED: 'We could not publish your review.',
};

/** Lets verified buyers write a review, and tells others why they can't. */
export function WriteReview({ productId, slug }: { productId: number; slug: string }) {
  const customerId = useAuth(({ session }) =>
    session?.user.role === 'CUSTOMER' ? session.user.id : null,
  );
  if (customerId === null) {
    return (
      <p className="body-sm text-ink-soft">
        Bought this product?{' '}
        <Link
          href={`/login?next=${encodeURIComponent(productHref(slug))}`}
          className="text-ink underline underline-offset-4"
        >
          Log in
        </Link>{' '}
        to write a review.
      </p>
    );
  }
  return <CustomerReview key={customerId} productId={productId} />;
}

function CustomerReview({ productId }: { productId: number }) {
  const path = `/products/${productId}/reviews`;
  const { data, reload } = useQuery<MyReview>(`${path}/mine`);
  const [writing, setWriting] = useState(false);

  if (!data) return null;
  if (data.review) {
    return (
      <p role="status" className="body-sm text-ink-soft">
        {OWN_REVIEW[data.review.status]}
      </p>
    );
  }
  if (!data.canReview) {
    return (
      <p className="body-sm text-ink-soft">
        You can review this product once your order with it has been delivered.
      </p>
    );
  }
  return (
    <>
      <Button variant="secondary" size="md" onClick={() => setWriting(true)}>
        Write a review
      </Button>
      {writing && (
        <ReviewForm
          path={path}
          onClose={() => setWriting(false)}
          onSent={() => {
            setWriting(false);
            reload();
          }}
        />
      )}
    </>
  );
}

function ReviewForm({
  path,
  onClose,
  onSent,
}: {
  path: string;
  onClose: () => void;
  onSent: () => void;
}) {
  const [rating, setRating] = useState(0);
  const [title, setTitle] = useState('');
  const [comment, setComment] = useState('');
  const [checked, setChecked] = useState(false);
  const { busy, error, fields, run } = useAction();

  async function submit(event: FormEvent) {
    event.preventDefault();
    setChecked(true);
    if (busy || rating === 0 || !comment.trim()) return;
    const review = { rating, title: title.trim() || undefined, comment: comment.trim() };
    if (!(await run(() => api.post(path, review)))) onSent();
  }

  return (
    <Modal title="Write a review" onClose={onClose}>
      <form onSubmit={(event) => void submit(event)} noValidate className="space-y-4">
        <FormError error={error} />
        <RatingField
          value={rating}
          error={checked && rating === 0 ? 'Choose a rating.' : fields.rating}
          onChange={setRating}
        />
        <TextField
          label="Title (optional)"
          size="md"
          maxLength={120}
          value={title}
          error={fields.title}
          onChange={({ target }) => setTitle(target.value)}
        />
        <TextAreaField
          label="Your review"
          size="md"
          rows={5}
          maxLength={2000}
          value={comment}
          error={checked && !comment.trim() ? 'Write a few words.' : fields.comment}
          onChange={({ target }) => setComment(target.value)}
        />
        <p className="text-xs text-ink-soft">
          We show your first name and the first letter of your last name.
        </p>
        <Button type="submit" size="md" loading={busy} className="w-full">
          Submit review
        </Button>
      </form>
    </Modal>
  );
}

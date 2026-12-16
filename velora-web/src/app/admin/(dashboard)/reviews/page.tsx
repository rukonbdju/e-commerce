'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { Card, ErrorMessage, ListState, PageHeader } from '@/components/admin/common';
import { Button } from '@/components/ui/button';
import { Pagination } from '@/components/ui/pagination';
import { Rating } from '@/components/ui/rating';
import { Tabs } from '@/components/ui/tabs';
import { useAction, useQuery } from '@/hooks/use-api';
import { useUrlFilters } from '@/hooks/use-url-filters';
import { api } from '@/lib/api-client';
import { formatDateTime } from '@/lib/formatters';
import type { AdminReview, ReviewStatus } from '@/types/review';
import { confirmAction } from '@/store/confirm';

const TABS: { id: ReviewStatus; label: string }[] = [
  { id: 'PENDING', label: 'Pending' },
  { id: 'APPROVED', label: 'Approved' },
  { id: 'REJECTED', label: 'Rejected' },
];

export default function ReviewsPage() {
  const filters = useUrlFilters();
  const active = TABS.find(({ id }) => id === filters.get('status'))?.id ?? 'PENDING';
  return (
    <>
      <PageHeader
        title="Reviews"
        description="Reviews from verified buyers appear in the shop once you approve them."
      />
      <Tabs<ReviewStatus>
        label="Review status"
        active={active}
        onChange={(status) => filters.set({ status })}
        tabs={TABS.map((tab) => ({ ...tab, content: <ReviewList status={tab.id} /> }))}
      />
    </>
  );
}

function ReviewList({ status }: { status: ReviewStatus }) {
  const filters = useUrlFilters();
  const list = useQuery<AdminReview[]>('/admin/reviews', { status, page: filters.page });
  const { busy, error, run } = useAction();

  async function change(request: () => Promise<unknown>) {
    await run(request);
    list.reload();
  }

  const moderate = (id: number, next: ReviewStatus) =>
    change(() => api.patch(`/admin/reviews/${id}`, { status: next }));

  async function remove(id: number) {
    if (
      !(await confirmAction({
        title: 'Delete this review?',
        text: 'The customer can then write a new one.',
        action: 'Delete',
      }))
    )
      return;
    void change(() => api.delete(`/admin/reviews/${id}`));
  }

  return (
    <>
      <ErrorMessage error={error} />
      <ListState list={list} empty="No reviews here.">
        <ul className="space-y-3">
          {list.data?.map((review) => (
            <li key={review.id}>
              <Review review={review}>
                {status !== 'APPROVED' && (
                  <Button disabled={busy} onClick={() => void moderate(review.id, 'APPROVED')}>
                    Approve
                  </Button>
                )}
                {status !== 'REJECTED' && (
                  <Button
                    variant="secondary"
                    disabled={busy}
                    onClick={() => void moderate(review.id, 'REJECTED')}
                  >
                    Reject
                  </Button>
                )}
                <Button
                  variant="ghost"
                  className="text-danger! not-disabled:hover:bg-danger/10!"
                  disabled={busy}
                  onClick={() => void remove(review.id)}
                >
                  Delete
                </Button>
              </Review>
            </li>
          ))}
        </ul>
      </ListState>
      {list.meta && <Pagination meta={list.meta} onChange={(page) => filters.set({ page })} />}
    </>
  );
}

function Review({
  review: { rating, title, comment, createdAt, product, user, order },
  children,
}: {
  review: AdminReview;
  children: ReactNode;
}) {
  return (
    <Card aria-label={`Review of ${product.name}`} className="space-y-2 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href={`/admin/products/${product.id}`}
          className="font-medium underline-offset-4 hover:underline"
        >
          {product.name}
        </Link>
        <Rating value={rating} />
      </div>
      {title && <p className="font-medium wrap-anywhere">{title}</p>}
      <p className="wrap-anywhere whitespace-pre-line">{comment}</p>
      <p className="text-xs text-ink-soft">
        <Link href={`/admin/customers/${user.id}`} className="underline underline-offset-4">
          {user.fullName}
        </Link>{' '}
        ·{' '}
        <Link href={`/admin/orders/${order.id}`} className="underline underline-offset-4">
          {order.orderNumber}
        </Link>{' '}
        · {formatDateTime(createdAt)}
      </p>
      <div className="flex flex-wrap items-center gap-2 pt-1">{children}</div>
    </Card>
  );
}

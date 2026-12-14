/** Both for the first page, from the server, and for those loaded later. */
export const REVIEWS_PER_PAGE = 5;

export type ReviewStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

interface ReviewText {
  id: number;
  /** 1 to 5. */
  rating: number;
  title: string | null;
  comment: string;
  createdAt: string;
}

/** An approved review, as `GET /products/:id/reviews` shows it to everyone. */
export interface ProductReview extends ReviewText {
  /** Shortened, such as "Farhana R." */
  authorName: string;
}

/** What `GET /products/:id/reviews/mine` returns. */
export interface MyReview {
  canReview: boolean;
  review: (ReviewText & { status: ReviewStatus }) | null;
}

/** A row of `GET /admin/reviews`. */
export interface AdminReview extends ReviewText {
  status: ReviewStatus;
  product: { id: number; name: string; slug: string; status: 'DRAFT' | 'ACTIVE' | 'ARCHIVED' };
  user: { id: number; fullName: string; email: string };
  order: { id: number; orderNumber: string };
}

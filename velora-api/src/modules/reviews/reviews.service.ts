import { Injectable } from '@nestjs/common';
import { InjectConnection } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { apiError } from '../../common/api-error';
import { Page, pageWindow, type PageQueryDto } from '../../common/pagination';
import { findOrFail } from '../../database/model-helpers';
import { Order, OrderItem, Product, Review, User } from '../../database/models';
import { recordAudit, type Actor } from '../audit/audit';
import { RevalidationService } from '../revalidation/revalidation.service';
import type { AdminReviewQueryDto, CreateReviewDto } from './reviews.dto';

/** "Farhana Akter Rahman" becomes "Farhana R.", because anyone can read reviews. */
function shortName(fullName: string): string {
  const [first = '', ...others] = fullName.trim().split(/\s+/);
  const last = others.at(-1);
  return last ? `${first} ${[...last][0]}.` : first;
}

const ownView = ({ id, rating, title, comment, status, createdAt }: Review) => ({
  id,
  rating,
  title,
  comment,
  status,
  createdAt,
});

@Injectable()
export class ReviewsService {
  constructor(
    @InjectConnection() private readonly sequelize: Sequelize,
    private readonly revalidation: RevalidationService,
  ) {}

  async listApproved(productId: number, query: PageQueryDto) {
    await this.assertPublished(productId);
    const { rows, count } = await Review.findAndCountAll({
      where: { productId, status: 'APPROVED' },
      include: [{ model: User, attributes: ['fullName'] }],
      order: [['id', 'DESC']],
      ...pageWindow(query),
    });
    const reviews = rows.map(({ id, rating, title, comment, createdAt, user }) => ({
      id,
      rating,
      title,
      comment,
      authorName: shortName(user!.fullName),
      createdAt,
    }));
    return new Page(reviews, count, query);
  }

  async mine(productId: number, userId: number) {
    await this.assertPublished(productId);
    const review = await Review.findOne({ where: { productId, userId } });
    if (review) return { canReview: false, review: ownView(review) };
    return { canReview: (await this.findPurchase(productId, userId)) !== null, review: null };
  }

  /** A second review of the same product fails on the unique index: ALREADY_REVIEWED. */
  async create(productId: number, userId: number, dto: CreateReviewDto) {
    await this.assertPublished(productId);
    const order = await this.findPurchase(productId, userId);
    if (!order) {
      const message = 'Only verified buyers with delivered orders can review this product.';
      throw apiError(403, 'NOT_VERIFIED_BUYER', message);
    }
    const { id } = await Review.create({ ...dto, productId, userId, orderId: order.id });
    return ownView(await findOrFail(Review, id));
  }

  async listAll(query: AdminReviewQueryDto) {
    const { status } = query;
    const { rows, count } = await Review.findAndCountAll({
      where: status ? { status } : {},
      include: [
        // Reviews of deleted products can still be moderated.
        { model: Product, attributes: ['id', 'name', 'slug', 'status'], paranoid: false },
        { model: User, attributes: ['id', 'fullName', 'email'] },
        { model: Order, attributes: ['id', 'orderNumber'] },
      ],
      order: [['id', 'DESC']],
      ...pageWindow(query),
    });
    return new Page(rows, count, query);
  }

  async moderate(id: number, status: 'APPROVED' | 'REJECTED', actor: Actor) {
    const review = await this.change(id, async (review, transaction) => {
      const from = review.status;
      await review.update({ status, moderatedAt: new Date() }, { transaction });
      await recordAudit(
        actor,
        {
          action: `REVIEW_${status}`,
          entityType: 'review',
          entityId: id,
          payload: { from, to: status },
        },
        transaction,
      );
    });
    return { id, status: review.status, moderatedAt: review.moderatedAt };
  }

  async remove(id: number, actor: Actor): Promise<{ id: number }> {
    await this.change(id, async (review, transaction) => {
      await review.destroy({ transaction });
      await recordAudit(
        actor,
        {
          action: 'REVIEW_DELETE',
          entityType: 'review',
          entityId: id,
          payload: { before: review },
        },
        transaction,
      );
    });
    return { id };
  }

  /**
   * Changes a review and recalculates the rating of its product. The product stays locked
   * meanwhile, and READ COMMITTED shows what a change that we waited for has saved.
   */
  private async change(
    id: number,
    run: (review: Review, transaction: Transaction) => Promise<void>,
  ): Promise<Review> {
    const { productId } = await findOrFail(Review, id, { attributes: ['productId'] });
    const changed = await this.sequelize.transaction(
      { isolationLevel: Transaction.ISOLATION_LEVELS.READ_COMMITTED },
      async (transaction) => {
        const lock = transaction.LOCK.UPDATE;
        await Product.findByPk(productId, {
          attributes: ['id'],
          paranoid: false,
          transaction,
          lock,
        });
        const review = await findOrFail(Review, id, { transaction, lock });
        await run(review, transaction);
        // Keeps `updated_at`, which says when the product itself last changed.
        await this.sequelize.query(
          `UPDATE products p SET
             p.average_rating = (SELECT COALESCE(ROUND(AVG(r.rating), 2), 0) FROM reviews r
               WHERE r.product_id = p.id AND r.status = 'APPROVED'),
             p.review_count = (SELECT COUNT(*) FROM reviews r
               WHERE r.product_id = p.id AND r.status = 'APPROVED'),
             p.updated_at = p.updated_at
           WHERE p.id = :productId`,
          { replacements: { productId }, transaction },
        );
        return review;
      },
    );
    await this.revalidation.clearProduct(productId);
    return changed;
  }

  private async assertPublished(productId: number): Promise<void> {
    await findOrFail(Product, productId, { attributes: ['id'], where: { status: 'ACTIVE' } });
  }

  /** A delivered order of this customer with the product in it. */
  private findPurchase(productId: number, userId: number): Promise<Order | null> {
    return Order.findOne({
      attributes: ['id'],
      where: { userId, status: 'DELIVERED' },
      include: [{ model: OrderItem, attributes: [], where: { productId } }],
      order: [['id', 'DESC']],
      subQuery: false,
    });
  }
}

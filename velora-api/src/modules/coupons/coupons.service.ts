import { Injectable } from '@nestjs/common';
import { InjectConnection } from '@nestjs/sequelize';
import type { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { apiError } from '../../common/api-error';
import { toMoney } from '../../common/utils/money.util';
import { definedOnly, findOrFail } from '../../database/model-helpers';
import { Coupon } from '../../database/models';
import { recordAudit, type Actor } from '../audit/audit';
import type { CartOwner } from '../cart/cart-owner';
import { CartService } from '../cart/cart.service';
import { couponProblem, discountFor, UNKNOWN_COUPON } from './coupon-rules';
import type { CreateCouponDto, UpdateCouponDto } from './coupons.dto';

/** Rules between fields, checked on the whole coupon because an update may send only one. */
function assertConsistent({ discountType, discountValue, startsAt, expiresAt }: Coupon): void {
  const invalid = (field: string, message: string) =>
    apiError(400, 'VALIDATION_ERROR', message, [{ field, messages: [message] }]);
  if (discountType === 'PERCENTAGE' && discountValue > 100) {
    throw invalid('discountValue', 'A percentage can be at most 100.');
  }
  if (expiresAt <= startsAt) throw invalid('expiresAt', 'The end must be after the start.');
}

@Injectable()
export class CouponsService {
  constructor(
    private readonly cart: CartService,
    @InjectConnection() private readonly sequelize: Sequelize,
  ) {}

  /** What a code takes off the current cart. */
  async validate(owner: CartOwner, code: string) {
    const { items, subtotal } = await this.cart.view(owner);
    if (!items.some(({ available }) => available > 0)) {
      throw apiError(400, 'EMPTY_CART', 'Your bag is empty.');
    }
    const { coupon, discountAmount } = await this.apply(code, subtotal);
    return {
      code: coupon.code,
      subtotal,
      discountAmount,
      netSubtotal: toMoney(subtotal - discountAmount),
    };
  }

  /**
   * Finds a usable coupon and its discount, or responds INVALID_COUPON. In a transaction the
   * coupon stays locked, so checkout can count the use without passing the limit.
   */
  async apply(code: string, subtotal: number, transaction?: Transaction) {
    const coupon = await Coupon.findOne({
      where: { code: code.trim().toUpperCase() },
      transaction,
      lock: transaction?.LOCK.UPDATE,
    });
    if (!coupon) throw apiError(400, 'INVALID_COUPON', UNKNOWN_COUPON);
    const problem = couponProblem(coupon, subtotal, new Date());
    if (problem) throw apiError(400, 'INVALID_COUPON', problem);
    return { coupon, discountAmount: discountFor(coupon, subtotal) };
  }

  list(): Promise<Coupon[]> {
    return Coupon.findAll({ order: [['id', 'DESC']] });
  }

  get(id: number): Promise<Coupon> {
    return findOrFail(Coupon, id);
  }

  create(dto: CreateCouponDto, actor: Actor): Promise<Coupon> {
    return this.sequelize.transaction(async (transaction) => {
      const coupon = Coupon.build({ ...dto });
      assertConsistent(coupon);
      await coupon.save({ transaction });
      await coupon.reload({ transaction }); // fills in the columns left out
      await this.audit(actor, 'CREATE', coupon.id, { after: coupon }, transaction);
      return coupon;
    });
  }

  update(id: number, dto: UpdateCouponDto, actor: Actor): Promise<Coupon> {
    return this.sequelize.transaction(async (transaction) => {
      const coupon = await this.lock(id, transaction);
      const before = coupon.toJSON();
      coupon.set(definedOnly(dto));
      assertConsistent(coupon);
      await coupon.save({ transaction });
      await this.audit(actor, 'UPDATE', id, { before, after: coupon }, transaction);
      return coupon;
    });
  }

  remove(id: number, actor: Actor): Promise<void> {
    return this.sequelize.transaction(async (transaction) => {
      const coupon = await this.lock(id, transaction);
      await coupon.destroy({ transaction });
      await this.audit(actor, 'DELETE', id, { before: coupon }, transaction);
    });
  }

  private lock(id: number, transaction: Transaction): Promise<Coupon> {
    return findOrFail(Coupon, id, { transaction, lock: transaction.LOCK.UPDATE });
  }

  private audit(
    actor: Actor,
    change: 'CREATE' | 'UPDATE' | 'DELETE',
    entityId: number,
    payload: Record<string, unknown>,
    transaction: Transaction,
  ): Promise<void> {
    const action = `COUPON_${change}`;
    return recordAudit(actor, { action, entityType: 'coupon', entityId, payload }, transaction);
  }
}

import { Injectable } from '@nestjs/common';
import { InjectConnection } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { apiError } from '../../common/api-error';
import { findOrFail } from '../../database/model-helpers';
import {
  Coupon,
  Order,
  OrderItem,
  OrderStatusHistory,
  ProductVariant,
} from '../../database/models';
import type { MovementType } from '../../database/models/inventory-movement.model';
import { recordAudit, type Actor } from '../audit/audit';
import { InventoryService } from '../inventory/inventory.service';
import type { CashCollectionDto, UpdateOrderStatusDto } from './admin-orders.dto';
import { OrderNotificationsService } from './order-notifications.service';
import { nextStatuses, RESTORE_MOVEMENTS } from './order-status';

interface StatusChange extends UpdateOrderStatusDto {
  changedBy: number;
  /** Only when the admin makes the change. */
  adminId?: number;
}

/** Everything that happens to an order after it is placed. */
@Injectable()
export class OrderStatusService {
  constructor(
    private readonly inventory: InventoryService,
    private readonly notifications: OrderNotificationsService,
    @InjectConnection() private readonly sequelize: Sequelize,
  ) {}

  async update(id: number, dto: UpdateOrderStatusDto, actor: Actor): Promise<Order> {
    const order = await this.withOrder(id, async (locked, transaction) => {
      const from = locked.status;
      const { adminId } = actor;
      await this.change(locked, { ...dto, changedBy: adminId, adminId }, transaction);
      const { status: to, note, courierName, trackingCode } = dto;
      const payload = { from, to, note, courierName, trackingCode };
      const entry = { action: 'ORDER_STATUS_UPDATE', entityType: 'order', entityId: id, payload };
      await recordAudit(actor, entry, transaction);
    });
    this.notifications.statusChanged(order.id, order.status);
    return order;
  }

  /** Customers may cancel their own orders until the store confirms them. */
  async cancelOwn(id: number, userId: number): Promise<Order> {
    const order = await this.withOrder(id, async (locked, transaction) => {
      if (locked.userId !== userId) {
        throw apiError(404, 'ORDER_NOT_FOUND', 'We could not find this order.');
      }
      if (locked.status !== 'PENDING') {
        throw apiError(
          400,
          'CANCELLATION_NOT_ALLOWED',
          'This order can no longer be cancelled here. Please contact us.',
        );
      }
      await this.change(locked, { status: 'CANCELLED', changedBy: userId }, transaction);
    });
    this.notifications.statusChanged(order.id, order.status);
    return order;
  }

  collectCash(id: number, dto: CashCollectionDto, actor: Actor): Promise<Order> {
    return this.withOrder(id, async (order, transaction) => {
      if (order.status !== 'DELIVERED') {
        throw apiError(
          400,
          'CASH_COLLECTION_NOT_ALLOWED',
          'Cash can be recorded only for delivered orders.',
        );
      }
      const cashOf = ({ isCashCollected, cashCollectedAmount, cashCollectedAt }: Order) => ({
        isCashCollected,
        cashCollectedAmount,
        cashCollectedAt,
      });
      const before = cashOf(order);
      const { isCashCollected } = dto;
      await order.update(
        {
          isCashCollected,
          cashCollectedAmount: isCashCollected
            ? (dto.cashCollectedAmount ?? order.totalPayable)
            : null,
          cashCollectedAt: isCashCollected ? (dto.cashCollectedAt ?? new Date()) : null,
        },
        { transaction },
      );
      await recordAudit(
        actor,
        {
          action: 'ORDER_CASH_COLLECTION',
          entityType: 'order',
          entityId: id,
          payload: { before, after: cashOf(order) },
        },
        transaction,
      );
    });
  }

  /** Runs a change on the locked order and returns it. */
  private withOrder(
    id: number,
    run: (order: Order, transaction: Transaction) => Promise<void>,
  ): Promise<Order> {
    // READ COMMITTED: after waiting for a lock we must see what the other change did.
    return this.sequelize.transaction(
      { isolationLevel: Transaction.ISOLATION_LEVELS.READ_COMMITTED },
      async (transaction) => {
        const order = await findOrFail(Order, id, { transaction, lock: transaction.LOCK.UPDATE });
        await run(order, transaction);
        return order;
      },
    );
  }

  /** Locks variants and then the coupon, the same order as checkout. */
  private async change(
    order: Order,
    { status, note, courierName, trackingCode, changedBy, adminId }: StatusChange,
    transaction: Transaction,
  ): Promise<void> {
    const fromStatus = order.status;
    if (!nextStatuses(fromStatus).includes(status)) {
      throw apiError(
        400,
        'INVALID_STATUS_TRANSITION',
        `An order cannot go from ${fromStatus} to ${status}.`,
      );
    }
    const movementType = RESTORE_MOVEMENTS[status];
    const restores = movementType !== undefined && !order.stockRestored;
    if (restores) await this.restoreStock(order.id, movementType, adminId, transaction);
    if (status === 'CANCELLED' && order.couponId) {
      await this.giveBackCoupon(order.couponId, transaction);
    }
    await order.update(
      {
        status,
        ...(restores && { stockRestored: true }),
        ...(courierName && { courierName }),
        ...(trackingCode && { trackingCode }),
      },
      { transaction },
    );
    await OrderStatusHistory.create(
      { orderId: order.id, fromStatus, toStatus: status, changedBy, note },
      { transaction },
    );
  }

  private async restoreStock(
    orderId: number,
    movementType: MovementType,
    adminId: number | undefined,
    transaction: Transaction,
  ): Promise<void> {
    const items = await OrderItem.findAll({ where: { orderId }, transaction });
    const variants = await ProductVariant.findAll({
      where: { id: items.flatMap(({ variantId }) => variantId ?? []) },
      order: [['id', 'ASC']],
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    for (const variant of variants) {
      const changeAmount = items
        .filter(({ variantId }) => variantId === variant.id)
        .reduce((sum, { quantity }) => sum + quantity, 0);
      await this.inventory.applyChange(
        variant,
        { changeAmount, movementType, orderId, adminId },
        transaction,
      );
    }
  }

  /** Failed deliveries and returns still count as a use: the parcel was sent. */
  private async giveBackCoupon(id: number, transaction: Transaction): Promise<void> {
    const coupon = await Coupon.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE });
    if (!coupon) return;
    await coupon.update({ usedCount: Math.max(0, coupon.usedCount - 1) }, { transaction });
  }
}

import { Injectable } from '@nestjs/common';
import { InjectConnection } from '@nestjs/sequelize';
import { col, Op, type Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { apiError } from '../../common/api-error';
import { Page, pageWindow } from '../../common/pagination';
import { dhakaDays } from '../../common/utils/dhaka-date.util';
import { contains, findOrFail } from '../../database/model-helpers';
import {
  Color,
  InventoryMovement,
  Product,
  ProductVariant,
  Size,
  User,
} from '../../database/models';
import type { MovementType } from '../../database/models/inventory-movement.model';
import { recordAudit, type Actor } from '../audit/audit';
import { RevalidationService } from '../revalidation/revalidation.service';
import type { AdjustStockDto, InventoryQueryDto, MovementQueryDto } from './inventory.dto';

interface StockChange {
  changeAmount: number;
  movementType: MovementType;
  adminId?: number;
  orderId?: number;
  note?: string | null;
}

@Injectable()
export class InventoryService {
  constructor(
    private readonly revalidation: RevalidationService,
    @InjectConnection() private readonly sequelize: Sequelize,
  ) {}

  /**
   * The only place that changes stock. The caller must have locked the variant in this
   * transaction (in ID order when there are several) and checked that enough is left.
   */
  async applyChange(
    variant: ProductVariant,
    { changeAmount, ...movement }: StockChange,
    transaction: Transaction,
  ): Promise<InventoryMovement> {
    const previousStock = variant.stockQuantity;
    const newStock = previousStock + changeAmount;
    await variant.update({ stockQuantity: newStock }, { transaction });
    if (previousStock > 0 !== newStock > 0) {
      transaction.afterCommit(() => this.revalidation.clearProductStock(variant.productId));
    }
    return InventoryMovement.create(
      { ...movement, variantId: variant.id, previousStock, changeAmount, newStock },
      { transaction },
    );
  }

  adjust(dto: AdjustStockDto, actor: Actor): Promise<InventoryMovement> {
    const { variantId, changeAmount, reason, note } = dto;
    return this.sequelize.transaction(async (transaction) => {
      const variant = await findOrFail(ProductVariant, variantId, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (variant.stockQuantity + changeAmount < 0) {
        throw apiError(
          400,
          'INSUFFICIENT_STOCK_FOR_ADJUSTMENT',
          `Only ${variant.stockQuantity} in stock.`,
          [{ variantId, requested: changeAmount, available: variant.stockQuantity }],
        );
      }
      const movement = await this.applyChange(
        variant,
        { changeAmount, movementType: reason, note, adminId: actor.adminId },
        transaction,
      );
      await recordAudit(
        actor,
        {
          action: 'INVENTORY_ADJUST',
          entityType: 'product_variant',
          entityId: variantId,
          payload: { changeAmount, reason, note, newStock: movement.newStock },
        },
        transaction,
      );
      return movement;
    });
  }

  async list(query: InventoryQueryDto): Promise<Page<ProductVariant>> {
    const { q, lowStockOnly } = query;
    const { rows, count } = await ProductVariant.findAndCountAll({
      where: {
        ...(lowStockOnly && {
          stockQuantity: { [Op.lte]: col('ProductVariant.low_stock_threshold') },
        }),
        ...(q && { [Op.or]: [{ sku: contains(q) }, { '$product.name$': contains(q) }] }),
      },
      include: [
        { model: Product, attributes: ['id', 'name', 'slug', 'status'], required: true },
        Size,
        Color,
      ],
      order: [
        ['stockQuantity', 'ASC'],
        ['id', 'ASC'],
      ],
      ...pageWindow(query),
    });
    return new Page(rows, count, query);
  }

  async movements(query: MovementQueryDto): Promise<Page<InventoryMovement>> {
    const { variantId, type, from, to } = query;
    const { rows, count } = await InventoryMovement.findAndCountAll({
      where: {
        ...(variantId && { variantId }),
        ...(type && { movementType: type }),
        ...((from || to) && { createdAt: dhakaDays({ from, to }) }),
      },
      include: [
        {
          model: ProductVariant,
          attributes: ['id', 'sku'],
          include: [
            { model: Product, attributes: ['id', 'name'], paranoid: false },
            { model: Size, attributes: ['id', 'name'] },
            { model: Color, attributes: ['id', 'name'] },
          ],
        },
        { model: User, attributes: ['id', 'fullName'] },
      ],
      order: [['id', 'DESC']],
      ...pageWindow(query),
    });
    return new Page(rows, count, query);
  }
}

import { Injectable } from '@nestjs/common';
import { InjectConnection } from '@nestjs/sequelize';
import { col, fn, Op, Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { apiError } from '../../common/api-error';
import { assertBdDistrict } from '../../common/bd-locations';
import { formatBdt, toMoney } from '../../common/utils/money.util';
import {
  Address,
  BlacklistedPhone,
  CartItem,
  Order,
  OrderAddress,
  OrderItem,
  OrderStatusHistory,
  User,
  type StoreSetting,
} from '../../database/models';
import type { CartOwner } from '../cart/cart-owner';
import { availableOf, CartService, imageOf } from '../cart/cart.service';
import { CouponsService } from '../coupons/coupons.service';
import { DeliveryService } from '../delivery/delivery.service';
import { orderTotals } from '../delivery/order-totals';
import { InventoryService } from '../inventory/inventory.service';
import { SettingsService } from '../settings/settings.service';
import { OrderNotificationsService } from './order-notifications.service';
import { nextOrderNumber, orderNumberStart } from './order-number';
import { orderNotFound } from './order-status';
import type { PlaceOrderDto, PreviewOrderDto } from './orders.dto';

const DUPLICATE_WINDOW_MS = 2 * 60 * 1000;

const lineTotal = ({ variant, quantity }: CartItem) => toMoney(variant!.effectivePrice * quantity);

function assertAvailable(items: CartItem[]): void {
  if (items.length === 0) throw apiError(400, 'EMPTY_CART', 'Your bag is empty.');
  const missing = items
    .map(({ variantId, variant, quantity }) => ({
      variantId,
      requested: quantity,
      available: availableOf(variant!),
    }))
    .filter(({ requested, available }) => requested > available);
  if (missing.length === 0) return;
  const message = 'Some items in your bag are no longer available in this quantity.';
  throw apiError(409, 'INSUFFICIENT_STOCK', message, missing);
}

function assertWithinLimits(
  { maxCodAmount, maxCodItems }: StoreSetting,
  itemsCount: number,
  totalPayable: number,
): void {
  if (itemsCount <= maxCodItems && totalPayable <= maxCodAmount) return;
  throw apiError(
    400,
    'COD_CAP_EXCEEDED',
    `An order can have at most ${maxCodItems} items and cost at most ${formatBdt(maxCodAmount)}.`,
    [{ maxCodItems, maxCodAmount, itemsCount, totalPayable }],
  );
}

function snapshot(orderId: number, item: CartItem) {
  const variant = item.variant!;
  const product = variant.product!;
  return {
    orderId,
    productId: product.id,
    variantId: variant.id,
    productNameSnapshot: product.name,
    brandNameSnapshot: product.brand?.name,
    skuSnapshot: variant.sku,
    sizeSnapshot: variant.size!.name,
    colorSnapshot: variant.color!.name,
    imageUrlSnapshot: imageOf(variant)?.url,
    unitPrice: variant.effectivePrice,
    quantity: item.quantity,
    lineTotal: lineTotal(item),
  };
}

@Injectable()
export class OrdersService {
  constructor(
    private readonly cart: CartService,
    private readonly coupons: CouponsService,
    private readonly delivery: DeliveryService,
    private readonly inventory: InventoryService,
    private readonly notifications: OrderNotificationsService,
    private readonly settings: SettingsService,
    @InjectConnection() private readonly sequelize: Sequelize,
  ) {}

  /** What the order would cost, or the reason it would be refused. */
  async preview(owner: CartOwner, dto: PreviewOrderDto) {
    assertBdDistrict(dto);
    const items = await this.cart.checkoutItems(owner);
    const { totals, itemsCount, coupon, zone } = await this.quote(items, dto);
    return {
      ...totals,
      itemsCount,
      couponCode: coupon?.code ?? null,
      deliveryZone: { name: zone.name, estimatedDays: zone.estimatedDays },
    };
  }

  /** Creates the order once per key; later calls get the same order back. */
  async place(
    owner: CartOwner,
    key: string,
    dto: PlaceOrderDto,
  ): Promise<{ order: Order; created: boolean }> {
    const earlier = await this.findByKey(key);
    if (earlier) return { order: earlier, created: false };
    assertBdDistrict(dto);
    if ((await BlacklistedPhone.count({ where: { phone: dto.phone } })) > 0) {
      const message = 'We cannot accept orders from this phone number. Please contact us.';
      throw apiError(403, 'PHONE_BLACKLISTED', message);
    }
    let order: Order;
    try {
      // READ COMMITTED: after waiting for a lock we must see what the other order changed.
      order = await this.sequelize.transaction(
        { isolationLevel: Transaction.ISOLATION_LEVELS.READ_COMMITTED },
        (transaction) => this.create(owner, key, dto, transaction),
      );
    } catch (error) {
      // A double click: the other request took the cart, or the key, while this one waited.
      const winner = await this.findByKey(key);
      if (winner) return { order: winner, created: false };
      throw error;
    }
    this.notifications.orderPlaced(order.id);
    return { order, created: true };
  }

  /** Gives a guest's order to a customer, and its address if they have saved none yet. */
  claim(userId: number, idempotencyKey: string): Promise<Order> {
    return this.sequelize.transaction(async (transaction) => {
      const order = await Order.findOne({
        where: { idempotencyKey },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!order || (order.userId !== null && order.userId !== userId)) {
        throw orderNotFound();
      }
      if (order.userId === userId) return order;
      await order.update({ userId }, { transaction });
      // Locked so that two claims at once don't both save a default address.
      await User.findByPk(userId, { transaction, lock: transaction.LOCK.UPDATE });
      if ((await Address.count({ where: { userId }, transaction })) === 0) {
        const { recipientName, phone, division, district, area, streetAddress, postalCode } =
          await OrderAddress.findOne({
            where: { orderId: order.id },
            rejectOnEmpty: true,
            transaction,
          });
        await Address.create(
          {
            userId,
            recipientName,
            phone,
            division,
            district,
            area,
            streetAddress,
            postalCode,
            isDefault: true,
          },
          { transaction },
        );
      }
      return order;
    });
  }

  private findByKey(idempotencyKey: string): Promise<Order | null> {
    return Order.findOne({ where: { idempotencyKey } });
  }

  /**
   * Locks the cart, products, variants, coupon and settings, in that order. Every query needs
   * the transaction: one without it waits for a second connection, which may never come free.
   * All orders queue for the settings, so that lock comes last and is held only briefly.
   */
  private async create(
    owner: CartOwner,
    key: string,
    dto: PlaceOrderDto,
    transaction: Transaction,
  ): Promise<Order> {
    const items = await this.cart.checkoutItems(owner, transaction);
    const { totals, coupon, zone } = await this.quote(items, dto, transaction);

    const userId = owner.userId ?? null;
    const order = await Order.create(
      {
        ...totals,
        orderNumber: key.replaceAll('-', ''), // unique until it gets its number below
        idempotencyKey: key,
        userId,
        guestEmail: dto.email,
        couponId: coupon?.id,
        couponCodeSnapshot: coupon?.code,
        deliveryZoneId: zone.id,
        customerNote: dto.customerNote,
      },
      { transaction },
    );
    const orderId = order.id;
    await OrderItem.bulkCreate(
      items.map((item) => snapshot(orderId, item)),
      { transaction },
    );
    const { recipientName, phone, division, district, area, streetAddress, postalCode } = dto;
    await OrderAddress.create(
      { orderId, recipientName, phone, division, district, area, streetAddress, postalCode },
      { transaction },
    );
    await OrderStatusHistory.create(
      { orderId, toStatus: 'PENDING', changedBy: userId },
      { transaction },
    );
    for (const { variant, quantity } of items) {
      await this.inventory.applyChange(
        variant!,
        { changeAmount: -quantity, movementType: 'ORDER_RESERVE', orderId },
        transaction,
      );
    }
    if (coupon) await coupon.update({ usedCount: coupon.usedCount + 1 }, { transaction });
    await CartItem.destroy({ where: { id: items.map(({ id }) => id) }, transaction });

    const settings = await this.settings.get(transaction, true);
    await this.assertNotRepeated(order, dto.phone, transaction);
    await order.update(
      { orderNumber: await this.nextNumber(settings, transaction) },
      { transaction },
    );
    return Order.findByPk(orderId, { rejectOnEmpty: true, transaction });
  }

  /** In a transaction, the coupon stays locked. */
  private async quote(items: CartItem[], dto: PreviewOrderDto, transaction?: Transaction) {
    assertAvailable(items);
    const subtotal = toMoney(items.reduce((sum, item) => sum + lineTotal(item), 0));
    const itemsCount = items.reduce((sum, { quantity }) => sum + quantity, 0);
    const { coupon, discountAmount } = dto.couponCode
      ? await this.coupons.apply(dto.couponCode, subtotal, transaction)
      : { coupon: null, discountAmount: 0 };
    const zone = await this.delivery.resolveZone(dto, transaction);
    const settings = await this.settings.get(transaction);
    const totals = orderTotals({
      subtotal,
      discount: discountAmount,
      charge: zone.chargeBdt,
      freeDeliveryThreshold: settings.freeDeliveryThreshold,
    });
    assertWithinLimits(settings, itemsCount, totals.totalPayable);
    return { totals, itemsCount, coupon, zone };
  }

  /**
   * Catches a second order by accident, such as from another tab or device. Correct only while
   * the settings are locked, as is `nextNumber`.
   */
  private async assertNotRepeated(
    { id, subtotal }: Order,
    phone: string,
    transaction: Transaction,
  ): Promise<void> {
    const repeated = await Order.findOne({
      where: {
        id: { [Op.ne]: id },
        subtotal,
        status: { [Op.ne]: 'CANCELLED' },
        createdAt: { [Op.gt]: new Date(Date.now() - DUPLICATE_WINDOW_MS) },
      },
      include: [{ model: OrderAddress, where: { phone }, required: true }],
      transaction,
    });
    if (!repeated) return;
    throw apiError(
      409,
      'DUPLICATE_ORDER',
      'You placed the same order a moment ago. To order again, please wait 2 minutes.',
    );
  }

  private async nextNumber(
    { orderPrefix }: StoreSetting,
    transaction: Transaction,
  ): Promise<string> {
    const start = orderNumberStart(orderPrefix, new Date());
    const last = await Order.findOne({
      attributes: ['orderNumber'],
      where: { orderNumber: { [Op.startsWith]: start } },
      // Not by ID: orders can get their numbers in another order. Longer comes after 9999.
      order: [
        [fn('LENGTH', col('order_number')), 'DESC'],
        ['orderNumber', 'DESC'],
      ],
      transaction,
    });
    return nextOrderNumber(start, last?.orderNumber);
  }
}

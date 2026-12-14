import { Injectable } from '@nestjs/common';
import type { WhereOptions } from 'sequelize';
import { Page, pageWindow, type PageQueryDto } from '../../common/pagination';
import {
  DeliveryZone,
  Order,
  OrderAddress,
  OrderItem,
  OrderStatusHistory,
} from '../../database/models';
import { orderNotFound } from './order-status';
import type { TrackOrderDto } from './orders.dto';

/**
 * What customers see of their orders. The columns are listed one by one, so that internal
 * notes, cash records and the idempotency key can't slip in.
 */
@Injectable()
export class CustomerOrdersService {
  async list(userId: number, query: PageQueryDto) {
    const { rows, count } = await Order.findAndCountAll({
      attributes: ['id', 'orderNumber', 'status', 'totalPayable', 'createdAt'],
      where: { userId },
      include: [{ model: OrderItem, attributes: ['orderId', 'quantity'], separate: true }],
      order: [['id', 'DESC']],
      ...pageWindow(query),
    });
    const orders = rows.map(({ id, orderNumber, status, totalPayable, createdAt, items }) => ({
      id,
      orderNumber,
      status,
      totalPayable,
      itemsCount: items!.reduce((sum, { quantity }) => sum + quantity, 0),
      createdAt,
    }));
    return new Page(orders, count, query);
  }

  async get(id: number, userId: number) {
    const order = await this.find({ id, userId });
    const { customerNote, address } = order;
    return { id, ...this.progress(order), customerNote, address };
  }

  /** Anyone with the number and phone can see this, so it names neither person nor place. */
  async track({ orderNumber, phone }: TrackOrderDto) {
    return this.progress(await this.find({ orderNumber, '$address.phone$': phone }));
  }

  private async find(where: WhereOptions<Order>): Promise<Order> {
    const order = await Order.findOne({
      attributes: [
        'id',
        'orderNumber',
        'status',
        'paymentMethod',
        'subtotal',
        'discountAmount',
        'deliveryCharge',
        'totalPayable',
        'customerNote',
        'courierName',
        'trackingCode',
        'createdAt',
      ],
      where,
      include: [
        {
          model: OrderAddress,
          attributes: [
            'recipientName',
            'phone',
            'division',
            'district',
            'area',
            'streetAddress',
            'postalCode',
          ],
        },
        { model: DeliveryZone, attributes: ['estimatedDays'] },
        {
          model: OrderItem,
          separate: true,
          attributes: [
            'id',
            'orderId',
            'productNameSnapshot',
            'sizeSnapshot',
            'colorSnapshot',
            'imageUrlSnapshot',
            'unitPrice',
            'quantity',
            'lineTotal',
          ],
          order: [['id', 'ASC']],
        },
        {
          model: OrderStatusHistory,
          separate: true,
          attributes: ['orderId', 'toStatus', 'createdAt'],
          order: [['id', 'ASC']],
        },
      ],
    });
    if (!order) throw orderNotFound();
    return order;
  }

  private progress(order: Order) {
    const { orderNumber, status, paymentMethod, courierName, trackingCode, createdAt } = order;
    const { subtotal, discountAmount, deliveryCharge, totalPayable } = order;
    return {
      orderNumber,
      status,
      paymentMethod,
      subtotal,
      discountAmount,
      deliveryCharge,
      totalPayable,
      courierName,
      trackingCode,
      createdAt,
      estimatedDays: order.deliveryZone?.estimatedDays ?? null,
      items: order.items!.map((item) => ({ ...item.get({ plain: true }), orderId: undefined })),
      timeline: order.history!.map((change) => ({
        status: change.toStatus,
        createdAt: change.createdAt,
      })),
    };
  }
}

import { Injectable } from '@nestjs/common';
import { Op } from 'sequelize';
import { Page, pageWindow } from '../../common/pagination';
import { dhakaDays } from '../../common/utils/dhaka-date.util';
import { contains, findOrFail } from '../../database/model-helpers';
import {
  DeliveryZone,
  Order,
  OrderAddress,
  OrderItem,
  OrderStatusHistory,
  User,
} from '../../database/models';
import { SettingsService } from '../settings/settings.service';
import type { OrderQueryDto } from './admin-orders.dto';
import { nextStatuses } from './order-status';

/** Phones are stored as 01XXXXXXXXX, but may be typed as +88 01812-345678. */
const phonePart = (q: string) => q.replace(/[\s-]/g, '').replace(/^\+?88(?=0)/, '');

@Injectable()
export class AdminOrdersService {
  constructor(private readonly settings: SettingsService) {}

  async list(query: OrderQueryDto) {
    const { status, q, from, to, cashCollected } = query;
    const { rows, count } = await Order.findAndCountAll({
      attributes: [
        'id',
        'orderNumber',
        'status',
        'totalPayable',
        'isCashCollected',
        'cashCollectedAmount',
        'createdAt',
      ],
      where: {
        ...(status && { status }),
        ...(cashCollected !== undefined && { isCashCollected: cashCollected }),
        ...((from || to) && { createdAt: dhakaDays({ from, to }) }),
        ...(q && {
          [Op.or]: [{ orderNumber: contains(q) }, { '$address.phone$': contains(phonePart(q)) }],
        }),
      },
      include: [
        { model: OrderAddress, attributes: ['recipientName', 'phone', 'district', 'area'] },
        { model: OrderItem, attributes: ['orderId', 'quantity'], separate: true },
      ],
      order: [['id', 'DESC']],
      ...pageWindow(query),
    });
    const orders = rows.map((order) => ({
      ...order.get({ plain: true }),
      items: undefined,
      itemsCount: order.items!.reduce((sum, { quantity }) => sum + quantity, 0),
    }));
    return new Page(orders, count, query);
  }

  /** Also has what the printed invoice needs. */
  async get(id: number) {
    const order = await findOrFail(Order, id, {
      // The key proves who placed the order, so it stays secret.
      attributes: { exclude: ['idempotencyKey'] },
      include: [
        OrderAddress,
        OrderItem,
        { model: User, attributes: ['id', 'fullName', 'email', 'phone'] },
        { model: DeliveryZone, attributes: ['id', 'name', 'estimatedDays'] },
        {
          model: OrderStatusHistory,
          include: [{ model: User, attributes: ['id', 'fullName', 'role'] }],
        },
      ],
      order: [
        ['items', 'id', 'ASC'],
        ['history', 'id', 'ASC'],
      ],
    });
    const { storeName, logoUrl, supportEmail, supportPhone, storeAddress } =
      await this.settings.get();
    return {
      ...order.get({ plain: true }),
      nextStatuses: nextStatuses(order.status),
      store: { storeName, logoUrl, supportEmail, supportPhone, storeAddress },
    };
  }
}

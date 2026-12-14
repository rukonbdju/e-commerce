import { Injectable } from '@nestjs/common';
import { Op } from 'sequelize';
import { Page, pageWindow } from '../../common/pagination';
import { phonePart } from '../../common/utils/bd-phone.util';
import { contains, findOrFail } from '../../database/model-helpers';
import { BlacklistedPhone, Order, User } from '../../database/models';
import type { CustomerQueryDto } from './customers.dto';

const FIELDS = ['id', 'fullName', 'email', 'phone', 'isActive', 'createdAt'];

/** Registered customers. Orders of guests are found by phone in `/admin/orders`. */
@Injectable()
export class CustomersService {
  async list(query: CustomerQueryDto) {
    const { q } = query;
    const phone = q && phonePart(q);
    const { rows, count } = await User.findAndCountAll({
      attributes: FIELDS,
      where: {
        role: 'CUSTOMER',
        ...(q && {
          [Op.or]: [
            { fullName: contains(q) },
            { email: contains(q) },
            ...(phone ? [{ phone: contains(phone) }] : []),
          ],
        }),
      },
      order: [['id', 'DESC']],
      ...pageWindow(query),
    });
    return new Page(await this.withHistory(rows), count, query);
  }

  async get(id: number) {
    const user = await findOrFail(User, id, { attributes: FIELDS, where: { role: 'CUSTOMER' } });
    const [[customer], orders] = await Promise.all([
      this.withHistory([user]),
      Order.findAll({
        attributes: ['id', 'orderNumber', 'status', 'totalPayable', 'createdAt'],
        where: { userId: id },
        order: [['id', 'DESC']],
      }),
    ]);
    return { ...customer!, orders };
  }

  /** Adds how the customers' orders went, and whether their phone is blocked. */
  private async withHistory(users: User[]) {
    const phones = users.flatMap(({ phone }) => phone ?? []);
    const [orders, blocked] = await Promise.all([
      Order.count({
        where: { userId: users.map(({ id }) => id) },
        attributes: ['userId', 'status'],
        group: ['userId', 'status'],
      }),
      BlacklistedPhone.findAll({ attributes: ['phone'], where: { phone: phones } }),
    ]);
    const blockedPhones = new Set(blocked.map(({ phone }) => phone));
    return users.map((user) => {
      const own = orders.filter(({ userId }) => userId === user.id);
      const total = (status?: string) =>
        own
          .filter((group) => !status || group.status === status)
          .reduce((sum, { count }) => sum + count, 0);
      return {
        ...user.get({ plain: true }),
        ordersCount: total(),
        deliveredCount: total('DELIVERED'),
        failedCount: total('FAILED_DELIVERY'),
        isBlacklisted: user.phone !== null && blockedPhones.has(user.phone),
      };
    });
  }
}

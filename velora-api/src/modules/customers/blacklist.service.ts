import { Injectable } from '@nestjs/common';
import { InjectConnection } from '@nestjs/sequelize';
import { Op, type Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { Page, pageWindow } from '../../common/pagination';
import { phonePart } from '../../common/utils/bd-phone.util';
import { contains, findOrFail } from '../../database/model-helpers';
import { BlacklistedPhone } from '../../database/models';
import { recordAudit, type Actor } from '../audit/audit';
import type { BlacklistPhoneDto, BlacklistQueryDto } from './customers.dto';

/** Phones that cannot order. OrdersService does the blocking. */
@Injectable()
export class BlacklistService {
  constructor(@InjectConnection() private readonly sequelize: Sequelize) {}

  async list(query: BlacklistQueryDto) {
    const { q } = query;
    const phone = q && phonePart(q);
    const { rows, count } = await BlacklistedPhone.findAndCountAll({
      attributes: ['id', 'phone', 'reason', 'createdAt'],
      where: q
        ? { [Op.or]: [{ reason: contains(q) }, ...(phone ? [{ phone: contains(phone) }] : [])] }
        : {},
      order: [['id', 'DESC']],
      ...pageWindow(query),
    });
    return new Page(rows, count, query);
  }

  /** A phone that is already on the list fails on the unique index. */
  add({ phone, reason }: BlacklistPhoneDto, actor: Actor) {
    return this.sequelize.transaction(async (transaction) => {
      const { id } = await BlacklistedPhone.create(
        { phone, reason, createdBy: actor.adminId },
        { transaction },
      );
      await this.audit(actor, 'PHONE_BLACKLIST', id, { phone, reason }, transaction);
      return { id, phone, reason };
    });
  }

  remove(id: number, actor: Actor): Promise<{ id: number }> {
    return this.sequelize.transaction(async (transaction) => {
      const entry = await findOrFail(BlacklistedPhone, id, { transaction });
      const { phone, reason } = entry;
      await entry.destroy({ transaction });
      await this.audit(actor, 'PHONE_UNBLACKLIST', id, { phone, reason }, transaction);
      return { id };
    });
  }

  private audit(
    actor: Actor,
    action: string,
    entityId: number,
    payload: Record<string, unknown>,
    transaction: Transaction,
  ): Promise<void> {
    const entry = { action, entityType: 'blacklisted_phone', entityId, payload };
    return recordAudit(actor, entry, transaction);
  }
}

import { Injectable } from '@nestjs/common';
import { InjectConnection } from '@nestjs/sequelize';
import type { OrderItem, Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { assertBdDistrict } from '../../common/bd-locations';
import { definedOnly, findOrFail } from '../../database/model-helpers';
import { Address, User } from '../../database/models';
import type { CreateAddressDto, UpdateAddressDto } from './account.dto';

const FIELDS = [
  'id',
  'label',
  'recipientName',
  'phone',
  'division',
  'district',
  'area',
  'streetAddress',
  'postalCode',
  'isDefault',
];

const DEFAULT_FIRST: OrderItem[] = [
  ['isDefault', 'DESC'],
  ['id', 'ASC'],
];

/** A customer's saved addresses. Exactly one is the default, unless there are none. */
@Injectable()
export class AddressesService {
  constructor(@InjectConnection() private readonly sequelize: Sequelize) {}

  list(userId: number): Promise<Address[]> {
    return Address.findAll({ attributes: FIELDS, where: { userId }, order: DEFAULT_FIRST });
  }

  create(userId: number, { isDefault, ...dto }: CreateAddressDto): Promise<Address> {
    assertBdDistrict(dto);
    return this.change(userId, async (transaction) => {
      const { id } = await Address.create({ ...dto, userId }, { transaction });
      if (isDefault) await this.setDefault(userId, id, transaction);
      else await this.ensureDefault(userId, transaction);
      return this.get(userId, id, transaction);
    });
  }

  update(userId: number, id: number, { isDefault, ...dto }: UpdateAddressDto): Promise<Address> {
    return this.change(userId, async (transaction) => {
      const address = await this.get(userId, id, transaction);
      address.set(definedOnly(dto));
      assertBdDistrict(address);
      await address.save({ transaction });
      if (isDefault) await this.setDefault(userId, id, transaction);
      return this.get(userId, id, transaction);
    });
  }

  remove(userId: number, id: number): Promise<{ id: number }> {
    return this.change(userId, async (transaction) => {
      const address = await this.get(userId, id, transaction);
      await address.destroy({ transaction });
      await this.ensureDefault(userId, transaction);
      return { id };
    });
  }

  private get(userId: number, id: number, transaction: Transaction): Promise<Address> {
    return findOrFail(Address, id, { attributes: FIELDS, where: { userId }, transaction });
  }

  /** Locks the user, so that two changes at once can't leave two defaults. */
  private change<T>(userId: number, run: (transaction: Transaction) => Promise<T>): Promise<T> {
    return this.sequelize.transaction(async (transaction) => {
      await User.findByPk(userId, { transaction, lock: transaction.LOCK.UPDATE });
      return run(transaction);
    });
  }

  private async setDefault(userId: number, id: number, transaction: Transaction): Promise<void> {
    await Address.update({ isDefault: false }, { where: { userId }, transaction });
    await Address.update({ isDefault: true }, { where: { userId, id }, transaction });
  }

  /** Makes the oldest address the default if none is. */
  private async ensureDefault(userId: number, transaction: Transaction): Promise<void> {
    const first = await Address.findOne({ where: { userId }, order: DEFAULT_FIRST, transaction });
    if (first && !first.isDefault) await first.update({ isDefault: true }, { transaction });
  }
}

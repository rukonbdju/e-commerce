import { Injectable } from '@nestjs/common';
import { InjectConnection } from '@nestjs/sequelize';
import { Op, type OrderItem, type Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { apiError } from '../../common/api-error';
import { BD_DIVISIONS, isBdDistrict } from '../../common/bd-locations';
import { definedOnly, findOrFail } from '../../database/model-helpers';
import { DeliveryZone, DeliveryZoneDistrict } from '../../database/models';
import { recordAudit, type Actor } from '../audit/audit';
import type { CreateDeliveryZoneDto, UpdateDeliveryZoneDto, ZoneDistrictDto } from './delivery.dto';

const DISTRICTS = { model: DeliveryZoneDistrict, as: 'districts' };
const ORDER: OrderItem[] = [
  ['id', 'ASC'],
  [DISTRICTS, 'district', 'ASC'],
  [DISTRICTS, 'area', 'ASC'],
];
// A function, because Sequelize changes the options it is given.
const withDistricts = () => ({
  include: [{ ...DISTRICTS, attributes: ['division', 'district', 'area'] }],
  order: ORDER,
});

const placeKey = ({ district, area }: Pick<DeliveryZoneDistrict, 'district' | 'area'>) =>
  `${district}/${area?.toLowerCase() ?? ''}`;

const defaultRequired = (message: string) => apiError(409, 'DEFAULT_ZONE_REQUIRED', message);

@Injectable()
export class DeliveryService {
  constructor(@InjectConnection() private readonly sequelize: Sequelize) {}

  /** What the checkout needs to choose an address and show its charge. */
  async getPublic() {
    const zones = await DeliveryZone.findAll({
      ...withDistricts(),
      attributes: ['id', 'name', 'chargeBdt', 'estimatedDays', 'isDefaultOutside'],
      where: { isActive: true },
    });
    return { zones, divisions: BD_DIVISIONS };
  }

  /** The zone of the area, else of its whole district, else the default one. */
  async resolveZone(
    { district, area }: { district: string; area: string },
    transaction?: Transaction,
  ): Promise<DeliveryZone> {
    // The columns ignore case.
    const match = await DeliveryZoneDistrict.findOne({
      where: { district: district.trim(), area: { [Op.or]: [area.trim(), null] } },
      include: [{ model: DeliveryZone, required: true, where: { isActive: true } }],
      order: [['area', 'DESC']], // null comes last
      transaction,
    });
    const zone =
      match?.zone ??
      (await DeliveryZone.findOne({ where: { isDefaultOutside: true }, transaction }));
    if (zone) return zone;
    throw apiError(503, 'DELIVERY_NOT_SEEDED', 'Delivery zones are missing. Run db:seed:init.');
  }

  list(): Promise<DeliveryZone[]> {
    return DeliveryZone.findAll(withDistricts());
  }

  get(id: number, transaction?: Transaction): Promise<DeliveryZone> {
    return findOrFail(DeliveryZone, id, { ...withDistricts(), transaction });
  }

  create(
    { districts = [], ...values }: CreateDeliveryZoneDto,
    actor: Actor,
  ): Promise<DeliveryZone> {
    return this.change(async (zones, transaction) => {
      const zone = DeliveryZone.build(values);
      if (!zones.some(({ isDefaultOutside }) => isDefaultOutside)) zone.isDefaultOutside = true;
      await this.save(zone, zones, transaction);
      await this.setDistricts(zone.id, districts, transaction);
      const after = await this.get(zone.id, transaction);
      await this.audit(actor, 'CREATE', zone.id, { after }, transaction);
      return after;
    });
  }

  update(
    id: number,
    { districts, ...values }: UpdateDeliveryZoneDto,
    actor: Actor,
  ): Promise<DeliveryZone> {
    return this.change(async (zones, transaction) => {
      const before = await this.get(id, transaction);
      const zone = zones.find((candidate) => candidate.id === id)!;
      if (zone.isDefaultOutside && values.isDefaultOutside === false) {
        throw defaultRequired('Make another zone the default instead.');
      }
      zone.set(definedOnly(values));
      await this.save(zone, zones, transaction);
      if (districts) await this.setDistricts(id, districts, transaction);
      const after = await this.get(id, transaction);
      await this.audit(actor, 'UPDATE', id, { before, after }, transaction);
      return after;
    });
  }

  remove(id: number, actor: Actor): Promise<void> {
    return this.change(async (_zones, transaction) => {
      const before = await this.get(id, transaction);
      if (before.isDefaultOutside) {
        throw defaultRequired('Make another zone the default before deleting this one.');
      }
      await before.destroy({ transaction });
      await this.audit(actor, 'DELETE', id, { before }, transaction);
    });
  }

  /** Locks every zone, because the rules compare them with each other. */
  private change<T>(
    run: (zones: DeliveryZone[], transaction: Transaction) => Promise<T>,
  ): Promise<T> {
    return this.sequelize.transaction(async (transaction) => {
      const zones = await DeliveryZone.findAll({
        order: ['id'],
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      return run(zones, transaction);
    });
  }

  /** Saves the zone and keeps exactly one default, which must be active. */
  private async save(
    zone: DeliveryZone,
    zones: DeliveryZone[],
    transaction: Transaction,
  ): Promise<void> {
    if (zone.isDefaultOutside && !zone.isActive) {
      throw defaultRequired('The default zone must stay active.');
    }
    await zone.save({ transaction });
    if (!zone.isDefaultOutside) return;
    for (const other of zones) {
      if (other.id !== zone.id) await other.update({ isDefaultOutside: false }, { transaction });
    }
  }

  private async setDistricts(
    deliveryZoneId: number,
    districts: ZoneDistrictDto[],
    transaction: Transaction,
  ): Promise<void> {
    const rows = districts.map(({ division, district, area = null }) => {
      if (!isBdDistrict(division, district)) {
        throw apiError(400, 'INVALID_DISTRICT', `${district} is not a district of ${division}.`);
      }
      return { deliveryZoneId, division, district, area };
    });
    const others = await DeliveryZoneDistrict.findAll({
      where: { deliveryZoneId: { [Op.ne]: deliveryZoneId } },
      transaction,
    });
    const taken = new Set(others.map(placeKey));
    for (const row of rows) {
      if (taken.has(placeKey(row))) {
        const name = row.area ? `${row.area}, ${row.district}` : row.district;
        throw apiError(409, 'DISTRICT_TAKEN', `${name} is already in a delivery zone.`);
      }
      taken.add(placeKey(row));
    }
    await DeliveryZoneDistrict.destroy({ where: { deliveryZoneId }, transaction });
    await DeliveryZoneDistrict.bulkCreate(rows, { transaction });
  }

  private audit(
    actor: Actor,
    change: 'CREATE' | 'UPDATE' | 'DELETE',
    entityId: number,
    payload: Record<string, unknown>,
    transaction: Transaction,
  ): Promise<void> {
    const action = `DELIVERY_ZONE_${change}`;
    return recordAudit(
      actor,
      { action, entityType: 'delivery_zone', entityId, payload },
      transaction,
    );
  }
}

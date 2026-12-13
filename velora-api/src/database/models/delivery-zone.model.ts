import type {
  CreationOptional,
  InferAttributes,
  InferCreationAttributes,
  NonAttribute,
} from 'sequelize';
import { Column, DataType, HasMany, Model, Table } from 'sequelize-typescript';
import { DeliveryZoneDistrict } from './delivery-zone-district.model';

@Table({ tableName: 'delivery_zones' })
export class DeliveryZone extends Model<
  InferAttributes<DeliveryZone>,
  InferCreationAttributes<DeliveryZone>
> {
  @Column({ type: DataType.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true })
  declare id: CreationOptional<number>;

  @Column({ type: DataType.STRING(80), allowNull: false })
  declare name: string;

  @Column({ type: DataType.DECIMAL(10, 2), allowNull: false })
  declare chargeBdt: number;

  @Column(DataType.STRING(40))
  declare estimatedDays: CreationOptional<string | null>;

  /** Covers every district that no zone lists. DeliveryService keeps exactly one such zone. */
  @Column({ type: DataType.BOOLEAN, allowNull: false, defaultValue: false })
  declare isDefaultOutside: CreationOptional<boolean>;

  @Column({ type: DataType.BOOLEAN, allowNull: false, defaultValue: true })
  declare isActive: CreationOptional<boolean>;

  declare createdAt: CreationOptional<Date>;

  declare updatedAt: CreationOptional<Date>;

  @HasMany(() => DeliveryZoneDistrict)
  declare districts?: NonAttribute<DeliveryZoneDistrict[]>;
}

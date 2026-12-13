import type {
  CreationOptional,
  InferAttributes,
  InferCreationAttributes,
  NonAttribute,
} from 'sequelize';
import { BelongsTo, Column, DataType, ForeignKey, Model, Table } from 'sequelize-typescript';
import { DeliveryZone } from './delivery-zone.model';

/** A district a zone covers, or only one area of it. An area wins over its whole district. */
@Table({ tableName: 'delivery_zone_districts', timestamps: false })
export class DeliveryZoneDistrict extends Model<
  InferAttributes<DeliveryZoneDistrict>,
  InferCreationAttributes<DeliveryZoneDistrict>
> {
  @Column({ type: DataType.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true })
  declare id: CreationOptional<number>;

  @ForeignKey(() => DeliveryZone)
  @Column({ type: DataType.BIGINT.UNSIGNED, allowNull: false })
  declare deliveryZoneId: number;

  @Column({ type: DataType.STRING(60), allowNull: false })
  declare division: string;

  @Column({ type: DataType.STRING(60), allowNull: false })
  declare district: string;

  /** Null means the whole district. */
  @Column(DataType.STRING(100))
  declare area: CreationOptional<string | null>;

  @BelongsTo(() => DeliveryZone)
  declare zone?: NonAttribute<DeliveryZone>;
}

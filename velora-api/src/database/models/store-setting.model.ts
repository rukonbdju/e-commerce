import type { CreationOptional, InferAttributes, InferCreationAttributes } from 'sequelize';
import { Column, DataType, Model, Table } from 'sequelize-typescript';

/** A single row with id 1, created by the seeder. */
@Table({ tableName: 'store_settings', createdAt: false })
export class StoreSetting extends Model<
  InferAttributes<StoreSetting>,
  InferCreationAttributes<StoreSetting>
> {
  @Column({ type: DataType.TINYINT.UNSIGNED, primaryKey: true, defaultValue: 1 })
  declare id: CreationOptional<number>;

  @Column({ type: DataType.STRING(100), allowNull: false, defaultValue: 'VELORA' })
  declare storeName: CreationOptional<string>;

  @Column({ type: DataType.STRING(200), defaultValue: 'Style for Every Generation.' })
  declare tagline: CreationOptional<string | null>;

  @Column(DataType.STRING(500))
  declare logoUrl: CreationOptional<string | null>;

  @Column({ type: DataType.STRING(10), allowNull: false, defaultValue: 'VLR' })
  declare orderPrefix: CreationOptional<string>;

  @Column({ type: DataType.STRING(191), allowNull: false })
  declare supportEmail: string;

  @Column({ type: DataType.STRING(20), allowNull: false })
  declare supportPhone: string;

  @Column(DataType.TEXT)
  declare storeAddress: CreationOptional<string | null>;

  @Column({ type: DataType.DECIMAL(10, 2), allowNull: false, defaultValue: 25000 })
  declare maxCodAmount: CreationOptional<number>;

  @Column({ type: DataType.INTEGER, allowNull: false, defaultValue: 10 })
  declare maxCodItems: CreationOptional<number>;

  /** Null turns free delivery off. */
  @Column({ type: DataType.DECIMAL(10, 2), defaultValue: 3000 })
  declare freeDeliveryThreshold: CreationOptional<number | null>;

  declare updatedAt: CreationOptional<Date>;
}

import type { CreationOptional, InferAttributes, InferCreationAttributes } from 'sequelize';
import { Column, DataType, ForeignKey, Model, Table } from 'sequelize-typescript';
import { Order } from './order.model';

/** A snapshot of where the order goes. */
@Table({ tableName: 'order_addresses', timestamps: false })
export class OrderAddress extends Model<
  InferAttributes<OrderAddress>,
  InferCreationAttributes<OrderAddress>
> {
  @Column({ type: DataType.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true })
  declare id: CreationOptional<number>;

  @ForeignKey(() => Order)
  @Column({ type: DataType.BIGINT.UNSIGNED, allowNull: false })
  declare orderId: number;

  @Column({ type: DataType.STRING(120), allowNull: false })
  declare recipientName: string;

  /** Normalized: 01XXXXXXXXX. */
  @Column({ type: DataType.STRING(20), allowNull: false })
  declare phone: string;

  @Column({ type: DataType.STRING(60), allowNull: false })
  declare division: string;

  @Column({ type: DataType.STRING(60), allowNull: false })
  declare district: string;

  @Column({ type: DataType.STRING(100), allowNull: false })
  declare area: string;

  @Column({ type: DataType.TEXT, allowNull: false })
  declare streetAddress: string;

  @Column(DataType.STRING(20))
  declare postalCode: CreationOptional<string | null>;
}

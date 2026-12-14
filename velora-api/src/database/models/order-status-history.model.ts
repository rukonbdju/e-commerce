import type {
  CreationOptional,
  InferAttributes,
  InferCreationAttributes,
  NonAttribute,
} from 'sequelize';
import { BelongsTo, Column, DataType, ForeignKey, Model, Table } from 'sequelize-typescript';
import { Order, type OrderStatus } from './order.model';
import { User } from './user.model';

@Table({ tableName: 'order_status_history', updatedAt: false })
export class OrderStatusHistory extends Model<
  InferAttributes<OrderStatusHistory>,
  InferCreationAttributes<OrderStatusHistory>
> {
  @Column({ type: DataType.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true })
  declare id: CreationOptional<number>;

  @ForeignKey(() => Order)
  @Column({ type: DataType.BIGINT.UNSIGNED, allowNull: false })
  declare orderId: number;

  /** Null for a new order. */
  @Column(DataType.STRING(30))
  declare fromStatus: CreationOptional<OrderStatus | null>;

  @Column({ type: DataType.STRING(30), allowNull: false })
  declare toStatus: OrderStatus;

  /** The admin or customer who did it; null for guests. */
  @ForeignKey(() => User)
  @Column(DataType.BIGINT.UNSIGNED)
  declare changedBy: CreationOptional<number | null>;

  @Column(DataType.STRING(255))
  declare note: CreationOptional<string | null>;

  declare createdAt: CreationOptional<Date>;

  @BelongsTo(() => User)
  declare changedByUser?: NonAttribute<User | null>;
}

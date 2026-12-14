import type {
  CreationOptional,
  InferAttributes,
  InferCreationAttributes,
  NonAttribute,
} from 'sequelize';
import {
  BelongsTo,
  Column,
  DataType,
  ForeignKey,
  HasMany,
  HasOne,
  Model,
  Table,
} from 'sequelize-typescript';
import { Coupon } from './coupon.model';
import { DeliveryZone } from './delivery-zone.model';
import { OrderAddress } from './order-address.model';
import { OrderItem } from './order-item.model';
import { OrderStatusHistory } from './order-status-history.model';
import { User } from './user.model';

export const ORDER_STATUSES = [
  'PENDING',
  'CONFIRMED',
  'PROCESSING',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
  'RETURNED',
  'FAILED_DELIVERY',
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

@Table({ tableName: 'orders' })
export class Order extends Model<InferAttributes<Order>, InferCreationAttributes<Order>> {
  @Column({ type: DataType.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true })
  declare id: CreationOptional<number>;

  @Column({ type: DataType.STRING(32), allowNull: false })
  declare orderNumber: string;

  @Column({ type: DataType.CHAR(36), allowNull: false })
  declare idempotencyKey: string;

  /** Null for guests. */
  @ForeignKey(() => User)
  @Column(DataType.BIGINT.UNSIGNED)
  declare userId: CreationOptional<number | null>;

  /** The email typed at checkout, by a guest or a customer. */
  @Column(DataType.STRING(191))
  declare guestEmail: CreationOptional<string | null>;

  @Column({ type: DataType.ENUM('COD'), allowNull: false, defaultValue: 'COD' })
  declare paymentMethod: CreationOptional<'COD'>;

  @Column({ type: DataType.ENUM(...ORDER_STATUSES), allowNull: false, defaultValue: 'PENDING' })
  declare status: CreationOptional<OrderStatus>;

  @Column({ type: DataType.DECIMAL(10, 2), allowNull: false })
  declare subtotal: number;

  @Column({ type: DataType.DECIMAL(10, 2), allowNull: false, defaultValue: 0 })
  declare discountAmount: CreationOptional<number>;

  @Column({ type: DataType.DECIMAL(10, 2), allowNull: false, defaultValue: 0 })
  declare deliveryCharge: CreationOptional<number>;

  @Column({ type: DataType.DECIMAL(10, 2), allowNull: false })
  declare totalPayable: number;

  @ForeignKey(() => Coupon)
  @Column(DataType.BIGINT.UNSIGNED)
  declare couponId: CreationOptional<number | null>;

  @Column(DataType.STRING(40))
  declare couponCodeSnapshot: CreationOptional<string | null>;

  @ForeignKey(() => DeliveryZone)
  @Column(DataType.BIGINT.UNSIGNED)
  declare deliveryZoneId: CreationOptional<number | null>;

  @Column(DataType.STRING(500))
  declare customerNote: CreationOptional<string | null>;

  @Column(DataType.STRING(500))
  declare adminNote: CreationOptional<string | null>;

  @Column(DataType.STRING(80))
  declare courierName: CreationOptional<string | null>;

  @Column(DataType.STRING(100))
  declare trackingCode: CreationOptional<string | null>;

  /** Set in the transaction that restores the stock, so that it happens only once. */
  @Column({ type: DataType.BOOLEAN, allowNull: false, defaultValue: false })
  declare stockRestored: CreationOptional<boolean>;

  @Column({ type: DataType.BOOLEAN, allowNull: false, defaultValue: false })
  declare isCashCollected: CreationOptional<boolean>;

  @Column(DataType.DECIMAL(10, 2))
  declare cashCollectedAmount: CreationOptional<number | null>;

  @Column(DataType.DATE)
  declare cashCollectedAt: CreationOptional<Date | null>;

  declare createdAt: CreationOptional<Date>;

  declare updatedAt: CreationOptional<Date>;

  @BelongsTo(() => User)
  declare user?: NonAttribute<User | null>;

  @BelongsTo(() => DeliveryZone)
  declare deliveryZone?: NonAttribute<DeliveryZone | null>;

  @HasMany(() => OrderItem)
  declare items?: NonAttribute<OrderItem[]>;

  @HasOne(() => OrderAddress)
  declare address?: NonAttribute<OrderAddress>;

  @HasMany(() => OrderStatusHistory)
  declare history?: NonAttribute<OrderStatusHistory[]>;
}

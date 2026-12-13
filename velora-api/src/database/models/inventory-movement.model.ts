import type {
  CreationOptional,
  InferAttributes,
  InferCreationAttributes,
  NonAttribute,
} from 'sequelize';
import { BelongsTo, Column, DataType, ForeignKey, Model, Table } from 'sequelize-typescript';
import { Order } from './order.model';
import { ProductVariant } from './product-variant.model';
import { User } from './user.model';

export const MANUAL_MOVEMENTS = ['MANUAL_RESTOCK', 'MANUAL_DAMAGED', 'MANUAL_CORRECTION'] as const;
export type ManualMovement = (typeof MANUAL_MOVEMENTS)[number];

export const MOVEMENT_TYPES = [
  'ORDER_RESERVE',
  'ORDER_CANCEL_RESTORE',
  'ORDER_RETURN_RESTORE',
  'ORDER_FAILED_RESTORE',
  ...MANUAL_MOVEMENTS,
] as const;
export type MovementType = (typeof MOVEMENT_TYPES)[number];

/** Append-only: the changes for a variant add up to its stock. */
@Table({ tableName: 'inventory_movements', updatedAt: false })
export class InventoryMovement extends Model<
  InferAttributes<InventoryMovement>,
  InferCreationAttributes<InventoryMovement>
> {
  @Column({ type: DataType.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true })
  declare id: CreationOptional<number>;

  @ForeignKey(() => ProductVariant)
  @Column({ type: DataType.BIGINT.UNSIGNED, allowNull: false })
  declare variantId: number;

  @ForeignKey(() => Order)
  @Column(DataType.BIGINT.UNSIGNED)
  declare orderId: CreationOptional<number | null>;

  @ForeignKey(() => User)
  @Column(DataType.BIGINT.UNSIGNED)
  declare adminId: CreationOptional<number | null>;

  @Column({ type: DataType.ENUM(...MOVEMENT_TYPES), allowNull: false })
  declare movementType: MovementType;

  @Column({ type: DataType.INTEGER, allowNull: false })
  declare previousStock: number;

  @Column({ type: DataType.INTEGER, allowNull: false })
  declare changeAmount: number;

  @Column({ type: DataType.INTEGER, allowNull: false })
  declare newStock: number;

  @Column(DataType.STRING(255))
  declare note: CreationOptional<string | null>;

  declare createdAt: CreationOptional<Date>;

  @BelongsTo(() => ProductVariant)
  declare variant?: NonAttribute<ProductVariant>;

  @BelongsTo(() => User)
  declare admin?: NonAttribute<User | null>;
}

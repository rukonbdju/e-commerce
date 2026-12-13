import type { CreationOptional, InferAttributes, InferCreationAttributes } from 'sequelize';
import { Column, DataType, ForeignKey, Model, Table } from 'sequelize-typescript';
import { Order } from './order.model';
import { ProductVariant } from './product-variant.model';
import { Product } from './product.model';

/** A snapshot: later changes to the product don't alter it. */
@Table({ tableName: 'order_items', timestamps: false })
export class OrderItem extends Model<
  InferAttributes<OrderItem>,
  InferCreationAttributes<OrderItem>
> {
  @Column({ type: DataType.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true })
  declare id: CreationOptional<number>;

  @ForeignKey(() => Order)
  @Column({ type: DataType.BIGINT.UNSIGNED, allowNull: false })
  declare orderId: number;

  @ForeignKey(() => Product)
  @Column(DataType.BIGINT.UNSIGNED)
  declare productId: CreationOptional<number | null>;

  @ForeignKey(() => ProductVariant)
  @Column(DataType.BIGINT.UNSIGNED)
  declare variantId: CreationOptional<number | null>;

  @Column({ type: DataType.STRING(200), allowNull: false })
  declare productNameSnapshot: string;

  @Column(DataType.STRING(100))
  declare brandNameSnapshot: CreationOptional<string | null>;

  @Column({ type: DataType.STRING(80), allowNull: false })
  declare skuSnapshot: string;

  @Column({ type: DataType.STRING(40), allowNull: false })
  declare sizeSnapshot: string;

  @Column({ type: DataType.STRING(50), allowNull: false })
  declare colorSnapshot: string;

  @Column(DataType.STRING(500))
  declare imageUrlSnapshot: CreationOptional<string | null>;

  @Column({ type: DataType.DECIMAL(10, 2), allowNull: false })
  declare unitPrice: number;

  @Column({ type: DataType.INTEGER, allowNull: false })
  declare quantity: number;

  @Column({ type: DataType.DECIMAL(10, 2), allowNull: false })
  declare lineTotal: number;
}

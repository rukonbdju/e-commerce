import type {
  CreationOptional,
  InferAttributes,
  InferCreationAttributes,
  NonAttribute,
} from 'sequelize';
import { BelongsTo, Column, DataType, ForeignKey, Model, Table } from 'sequelize-typescript';
import { Cart } from './cart.model';
import { ProductVariant } from './product-variant.model';

@Table({ tableName: 'cart_items' })
export class CartItem extends Model<InferAttributes<CartItem>, InferCreationAttributes<CartItem>> {
  @Column({ type: DataType.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true })
  declare id: CreationOptional<number>;

  @ForeignKey(() => Cart)
  @Column({ type: DataType.BIGINT.UNSIGNED, allowNull: false })
  declare cartId: number;

  @ForeignKey(() => ProductVariant)
  @Column({ type: DataType.BIGINT.UNSIGNED, allowNull: false })
  declare variantId: number;

  @Column({ type: DataType.INTEGER, allowNull: false })
  declare quantity: number;

  declare createdAt: CreationOptional<Date>;

  declare updatedAt: CreationOptional<Date>;

  @BelongsTo(() => ProductVariant)
  declare variant?: NonAttribute<ProductVariant>;
}

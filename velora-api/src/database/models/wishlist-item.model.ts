import type {
  CreationOptional,
  InferAttributes,
  InferCreationAttributes,
  NonAttribute,
} from 'sequelize';
import { BelongsTo, Column, DataType, ForeignKey, Model, Table } from 'sequelize-typescript';
import { Product } from './product.model';
import { Wishlist } from './wishlist.model';

@Table({ tableName: 'wishlist_items', updatedAt: false })
export class WishlistItem extends Model<
  InferAttributes<WishlistItem>,
  InferCreationAttributes<WishlistItem>
> {
  @Column({ type: DataType.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true })
  declare id: CreationOptional<number>;

  @ForeignKey(() => Wishlist)
  @Column({ type: DataType.BIGINT.UNSIGNED, allowNull: false })
  declare wishlistId: number;

  @ForeignKey(() => Product)
  @Column({ type: DataType.BIGINT.UNSIGNED, allowNull: false })
  declare productId: number;

  declare createdAt: CreationOptional<Date>;

  @BelongsTo(() => Wishlist)
  declare wishlist?: NonAttribute<Wishlist>;
}

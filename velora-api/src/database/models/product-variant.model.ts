import type {
  CreationOptional,
  InferAttributes,
  InferCreationAttributes,
  NonAttribute,
} from 'sequelize';
import { BelongsTo, Column, DataType, ForeignKey, Model, Table } from 'sequelize-typescript';
import { Color } from './color.model';
import { Product } from './product.model';
import { Size } from './size.model';

@Table({ tableName: 'product_variants' })
export class ProductVariant extends Model<
  InferAttributes<ProductVariant>,
  InferCreationAttributes<ProductVariant>
> {
  @Column({ type: DataType.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true })
  declare id: CreationOptional<number>;

  @ForeignKey(() => Product)
  @Column({ type: DataType.BIGINT.UNSIGNED, allowNull: false })
  declare productId: number;

  @ForeignKey(() => Size)
  @Column({ type: DataType.BIGINT.UNSIGNED, allowNull: false })
  declare sizeId: number;

  @ForeignKey(() => Color)
  @Column({ type: DataType.BIGINT.UNSIGNED, allowNull: false })
  declare colorId: number;

  @Column({ type: DataType.STRING(80), allowNull: false })
  declare sku: string;

  @Column({ type: DataType.DECIMAL(10, 2), allowNull: false })
  declare price: number;

  @Column(DataType.DECIMAL(10, 2))
  declare salePrice: CreationOptional<number | null>;

  /** Change it only through InventoryService, which keeps the ledger in step. */
  @Column({ type: DataType.INTEGER, allowNull: false, defaultValue: 0 })
  declare stockQuantity: CreationOptional<number>;

  @Column({ type: DataType.INTEGER, allowNull: false, defaultValue: 5 })
  declare lowStockThreshold: CreationOptional<number>;

  @Column(DataType.INTEGER.UNSIGNED)
  declare weightGrams: CreationOptional<number | null>;

  @Column({ type: DataType.BOOLEAN, allowNull: false, defaultValue: true })
  declare isActive: CreationOptional<boolean>;

  declare createdAt: CreationOptional<Date>;

  declare updatedAt: CreationOptional<Date>;

  @BelongsTo(() => Product)
  declare product?: NonAttribute<Product>;

  @BelongsTo(() => Size)
  declare size?: NonAttribute<Size>;

  @BelongsTo(() => Color)
  declare color?: NonAttribute<Color>;

  get effectivePrice(): NonAttribute<number> {
    return this.salePrice ?? this.price;
  }
}

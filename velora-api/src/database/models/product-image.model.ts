import type { CreationOptional, InferAttributes, InferCreationAttributes } from 'sequelize';
import { Column, DataType, ForeignKey, Model, Table } from 'sequelize-typescript';
import { Color } from './color.model';
import { Product } from './product.model';

@Table({ tableName: 'product_images', updatedAt: false })
export class ProductImage extends Model<
  InferAttributes<ProductImage>,
  InferCreationAttributes<ProductImage>
> {
  @Column({ type: DataType.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true })
  declare id: CreationOptional<number>;

  @ForeignKey(() => Product)
  @Column({ type: DataType.BIGINT.UNSIGNED, allowNull: false })
  declare productId: number;

  @ForeignKey(() => Color)
  @Column(DataType.BIGINT.UNSIGNED)
  declare colorId: CreationOptional<number | null>;

  @Column({ type: DataType.STRING(120), allowNull: false, field: 'imagekit_file_id' })
  declare imagekitFileId: string;

  @Column({ type: DataType.STRING(500), allowNull: false })
  declare url: string;

  @Column(DataType.STRING(200))
  declare altText: CreationOptional<string | null>;

  @Column({ type: DataType.INTEGER, allowNull: false, defaultValue: 0 })
  declare sortOrder: CreationOptional<number>;

  @Column({ type: DataType.BOOLEAN, allowNull: false, defaultValue: false })
  declare isPrimary: CreationOptional<boolean>;

  declare createdAt: CreationOptional<Date>;
}

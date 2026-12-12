import type { CreationOptional, InferAttributes, InferCreationAttributes } from 'sequelize';
import { Column, DataType, ForeignKey, Model, Table } from 'sequelize-typescript';
import { Product } from './product.model';

@Table({ tableName: 'product_attributes', timestamps: false })
export class ProductAttribute extends Model<
  InferAttributes<ProductAttribute>,
  InferCreationAttributes<ProductAttribute>
> {
  @Column({ type: DataType.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true })
  declare id: CreationOptional<number>;

  @ForeignKey(() => Product)
  @Column({ type: DataType.BIGINT.UNSIGNED, allowNull: false })
  declare productId: number;

  @Column({ type: DataType.STRING(60), allowNull: false, field: 'attr_key' })
  declare key: string;

  @Column({ type: DataType.STRING(150), allowNull: false, field: 'attr_value' })
  declare value: string;
}

import type {
  CreationOptional,
  InferAttributes,
  InferCreationAttributes,
  NonAttribute,
} from 'sequelize';
import { BelongsTo, Column, DataType, ForeignKey, Model, Table } from 'sequelize-typescript';
import { Order } from './order.model';
import { Product } from './product.model';
import { User } from './user.model';

export const REVIEW_STATUSES = ['PENDING', 'APPROVED', 'REJECTED'] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];

/** Customers see it only once it is approved. */
@Table({ tableName: 'reviews' })
export class Review extends Model<InferAttributes<Review>, InferCreationAttributes<Review>> {
  @Column({ type: DataType.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true })
  declare id: CreationOptional<number>;

  @ForeignKey(() => Product)
  @Column({ type: DataType.BIGINT.UNSIGNED, allowNull: false })
  declare productId: number;

  @ForeignKey(() => User)
  @Column({ type: DataType.BIGINT.UNSIGNED, allowNull: false })
  declare userId: number;

  /** The delivered order that proves the purchase. */
  @ForeignKey(() => Order)
  @Column({ type: DataType.BIGINT.UNSIGNED, allowNull: false })
  declare orderId: number;

  @Column({ type: DataType.TINYINT, allowNull: false })
  declare rating: number;

  @Column(DataType.STRING(120))
  declare title: CreationOptional<string | null>;

  @Column({ type: DataType.TEXT, allowNull: false })
  declare comment: string;

  @Column({ type: DataType.ENUM(...REVIEW_STATUSES), allowNull: false, defaultValue: 'PENDING' })
  declare status: CreationOptional<ReviewStatus>;

  @Column(DataType.DATE)
  declare moderatedAt: CreationOptional<Date | null>;

  declare createdAt: CreationOptional<Date>;

  declare updatedAt: CreationOptional<Date>;

  @BelongsTo(() => Product)
  declare product?: NonAttribute<Product | null>;

  @BelongsTo(() => User)
  declare user?: NonAttribute<User>;

  @BelongsTo(() => Order)
  declare order?: NonAttribute<Order>;
}

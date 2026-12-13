import type { CreationOptional, InferAttributes, InferCreationAttributes } from 'sequelize';
import { Column, DataType, Model, Table } from 'sequelize-typescript';

export const DISCOUNT_TYPES = ['PERCENTAGE', 'FIXED'] as const;
export type DiscountType = (typeof DISCOUNT_TYPES)[number];

@Table({ tableName: 'coupons' })
export class Coupon extends Model<InferAttributes<Coupon>, InferCreationAttributes<Coupon>> {
  @Column({ type: DataType.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true })
  declare id: CreationOptional<number>;

  /** In capital letters. */
  @Column({ type: DataType.STRING(40), allowNull: false })
  declare code: string;

  @Column({ type: DataType.ENUM(...DISCOUNT_TYPES), allowNull: false })
  declare discountType: DiscountType;

  @Column({ type: DataType.DECIMAL(10, 2), allowNull: false })
  declare discountValue: number;

  @Column({ type: DataType.DECIMAL(10, 2), allowNull: false, defaultValue: 0 })
  declare minOrderValue: CreationOptional<number>;

  /** The most a percentage may take off. */
  @Column(DataType.DECIMAL(10, 2))
  declare maxDiscountCap: CreationOptional<number | null>;

  @Column(DataType.INTEGER)
  declare maxUses: CreationOptional<number | null>;

  /** Only checkout changes it, on a locked row. */
  @Column({ type: DataType.INTEGER, allowNull: false, defaultValue: 0 })
  declare usedCount: CreationOptional<number>;

  @Column({ type: DataType.DATE, allowNull: false })
  declare startsAt: Date;

  @Column({ type: DataType.DATE, allowNull: false })
  declare expiresAt: Date;

  @Column({ type: DataType.BOOLEAN, allowNull: false, defaultValue: true })
  declare isActive: CreationOptional<boolean>;

  declare createdAt: CreationOptional<Date>;

  declare updatedAt: CreationOptional<Date>;
}

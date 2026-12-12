import type { CreationOptional, InferAttributes, InferCreationAttributes } from 'sequelize';
import { Column, DataType, Model, Table } from 'sequelize-typescript';

export const SIZE_GROUPS = [
  'BABY_APPAREL',
  'KIDS_APPAREL',
  'ADULT_APPAREL',
  'FOOTWEAR',
  'ACCESSORY',
  'ONE_SIZE',
] as const;
export type SizeGroup = (typeof SIZE_GROUPS)[number];

@Table({ tableName: 'sizes', timestamps: false })
export class Size extends Model<InferAttributes<Size>, InferCreationAttributes<Size>> {
  @Column({ type: DataType.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true })
  declare id: CreationOptional<number>;

  @Column({ type: DataType.STRING(40), allowNull: false })
  declare name: string;

  @Column({ type: DataType.ENUM(...SIZE_GROUPS), allowNull: false })
  declare sizeGroup: SizeGroup;

  @Column({ type: DataType.INTEGER, allowNull: false, defaultValue: 0 })
  declare sortOrder: CreationOptional<number>;

  @Column({ type: DataType.BOOLEAN, allowNull: false, defaultValue: true })
  declare isActive: CreationOptional<boolean>;
}

import type { CreationOptional, InferAttributes, InferCreationAttributes } from 'sequelize';
import { Column, DataType, ForeignKey, Model, Table } from 'sequelize-typescript';
import { User } from './user.model';

@Table({ tableName: 'blacklisted_phones', updatedAt: false })
export class BlacklistedPhone extends Model<InferAttributes<BlacklistedPhone>, InferCreationAttributes<BlacklistedPhone>> {
  @Column({ type: DataType.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true })
  declare id: CreationOptional<number>;

  @Column({ type: DataType.STRING(20), allowNull: false })
  declare phone: string;

  @Column({ type: DataType.STRING(255), allowNull: false })
  declare reason: string;

  @ForeignKey(() => User)
  @Column({ type: DataType.BIGINT.UNSIGNED, allowNull: false })
  declare createdBy: number;

  declare createdAt: CreationOptional<Date>;
}

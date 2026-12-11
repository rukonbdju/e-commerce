import type { CreationOptional, InferAttributes, InferCreationAttributes } from 'sequelize';
import { Column, DataType, ForeignKey, Model, Table } from 'sequelize-typescript';
import { User } from './user.model';

@Table({ tableName: 'addresses' })
export class Address extends Model<InferAttributes<Address>, InferCreationAttributes<Address>> {
  @Column({ type: DataType.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true })
  declare id: CreationOptional<number>;

  @ForeignKey(() => User)
  @Column({ type: DataType.BIGINT.UNSIGNED, allowNull: false })
  declare userId: number;

  @Column(DataType.STRING(40))
  declare label: CreationOptional<string | null>;

  @Column({ type: DataType.STRING(120), allowNull: false })
  declare recipientName: string;

  @Column({ type: DataType.STRING(20), allowNull: false })
  declare phone: string;

  @Column({ type: DataType.STRING(60), allowNull: false })
  declare division: string;

  @Column({ type: DataType.STRING(60), allowNull: false })
  declare district: string;

  @Column({ type: DataType.STRING(100), allowNull: false })
  declare area: string;

  @Column({ type: DataType.TEXT, allowNull: false })
  declare streetAddress: string;

  @Column(DataType.STRING(20))
  declare postalCode: CreationOptional<string | null>;

  @Column({ type: DataType.BOOLEAN, allowNull: false, defaultValue: false })
  declare isDefault: CreationOptional<boolean>;

  declare createdAt: CreationOptional<Date>;

  declare updatedAt: CreationOptional<Date>;
}

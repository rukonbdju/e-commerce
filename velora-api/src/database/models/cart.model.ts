import type { CreationOptional, InferAttributes, InferCreationAttributes } from 'sequelize';
import { Column, DataType, ForeignKey, Model, Table } from 'sequelize-typescript';
import { User } from './user.model';

/** Belongs to either a customer (`userId`) or a guest (`cartToken` and `expiresAt`). */
@Table({ tableName: 'carts' })
export class Cart extends Model<InferAttributes<Cart>, InferCreationAttributes<Cart>> {
  @Column({ type: DataType.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true })
  declare id: CreationOptional<number>;

  @ForeignKey(() => User)
  @Column(DataType.BIGINT.UNSIGNED)
  declare userId: CreationOptional<number | null>;

  @Column(DataType.CHAR(36))
  declare cartToken: CreationOptional<string | null>;

  @Column(DataType.DATE)
  declare expiresAt: CreationOptional<Date | null>;

  declare createdAt: CreationOptional<Date>;

  declare updatedAt: CreationOptional<Date>;
}

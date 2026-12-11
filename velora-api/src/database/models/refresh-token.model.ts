import type { CreationOptional, InferAttributes, InferCreationAttributes } from 'sequelize';
import { Column, DataType, ForeignKey, Model, Table } from 'sequelize-typescript';
import { User } from './user.model';

@Table({ tableName: 'refresh_tokens', updatedAt: false })
export class RefreshToken extends Model<InferAttributes<RefreshToken>, InferCreationAttributes<RefreshToken>> {
  @Column({ type: DataType.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true })
  declare id: CreationOptional<number>;

  @ForeignKey(() => User)
  @Column({ type: DataType.BIGINT.UNSIGNED, allowNull: false })
  declare userId: number;

  @Column({ type: DataType.CHAR(64), allowNull: false })
  declare tokenHash: string;

  @Column(DataType.STRING(255))
  declare userAgent: CreationOptional<string | null>;

  @Column(DataType.STRING(45))
  declare ipAddress: CreationOptional<string | null>;

  @Column({ type: DataType.DATE, allowNull: false })
  declare expiresAt: Date;

  @Column(DataType.DATE)
  declare revokedAt: CreationOptional<Date | null>;

  declare createdAt: CreationOptional<Date>;
}

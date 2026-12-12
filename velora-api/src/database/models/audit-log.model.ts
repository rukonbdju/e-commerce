import type { CreationOptional, InferAttributes, InferCreationAttributes } from 'sequelize';
import { Column, DataType, ForeignKey, Model, Table } from 'sequelize-typescript';
import { jsonColumn } from '../json-column';
import { User } from './user.model';

/** Append-only record of sensitive admin actions. */
@Table({ tableName: 'audit_logs', updatedAt: false })
export class AuditLog extends Model<InferAttributes<AuditLog>, InferCreationAttributes<AuditLog>> {
  @Column({ type: DataType.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true })
  declare id: CreationOptional<number>;

  @ForeignKey(() => User)
  @Column(DataType.BIGINT.UNSIGNED)
  declare adminId: CreationOptional<number | null>;

  @Column({ type: DataType.STRING(80), allowNull: false })
  declare action: string;

  @Column({ type: DataType.STRING(50), allowNull: false })
  declare entityType: string;

  @Column(DataType.BIGINT.UNSIGNED)
  declare entityId: CreationOptional<number | null>;

  @Column(jsonColumn('payload', 'payload_json'))
  declare payload: CreationOptional<Record<string, unknown> | null>;

  @Column(DataType.STRING(45))
  declare ipAddress: CreationOptional<string | null>;

  declare createdAt: CreationOptional<Date>;
}

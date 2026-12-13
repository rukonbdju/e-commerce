import type { CreationOptional, InferAttributes, InferCreationAttributes } from 'sequelize';
import { Column, DataType, ForeignKey, Model, Table } from 'sequelize-typescript';
import { Order } from './order.model';

/** The outcome of an email we tried to send. */
@Table({ tableName: 'notifications', updatedAt: false })
export class Notification extends Model<
  InferAttributes<Notification>,
  InferCreationAttributes<Notification>
> {
  @Column({ type: DataType.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true })
  declare id: CreationOptional<number>;

  @ForeignKey(() => Order)
  @Column(DataType.BIGINT.UNSIGNED)
  declare orderId: CreationOptional<number | null>;

  @Column({ type: DataType.STRING(191), allowNull: false })
  declare recipientEmail: string;

  @Column({ type: DataType.STRING(50), allowNull: false })
  declare templateType: string;

  @Column({ type: DataType.STRING(200), allowNull: false })
  declare subject: string;

  @Column({ type: DataType.ENUM('SENT', 'FAILED'), allowNull: false })
  declare status: 'SENT' | 'FAILED';

  @Column(DataType.TEXT)
  declare errorMessage: CreationOptional<string | null>;

  declare createdAt: CreationOptional<Date>;
}

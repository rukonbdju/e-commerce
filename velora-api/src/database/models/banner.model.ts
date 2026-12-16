import type { CreationOptional, InferAttributes, InferCreationAttributes } from 'sequelize';
import { Column, DataType, Model, Table } from 'sequelize-typescript';

/** A picture at the top of the home page that leads to another page of the shop. */
@Table({ tableName: 'banners' })
export class Banner extends Model<InferAttributes<Banner>, InferCreationAttributes<Banner>> {
  @Column({ type: DataType.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true })
  declare id: CreationOptional<number>;

  /** What the picture says, for those who cannot see it. */
  @Column({ type: DataType.STRING(160), allowNull: false })
  declare name: string;

  @Column({ type: DataType.STRING(500), allowNull: false })
  declare link: string;

  @Column(DataType.STRING(500))
  declare imageUrl: CreationOptional<string | null>;

  @Column({ type: DataType.STRING(120), field: 'imagekit_file_id' })
  declare imagekitFileId: CreationOptional<string | null>;

  @Column(DataType.STRING(500))
  declare mobileImageUrl: CreationOptional<string | null>;

  @Column({ type: DataType.STRING(120), field: 'mobile_imagekit_file_id' })
  declare mobileImagekitFileId: CreationOptional<string | null>;

  @Column({ type: DataType.INTEGER, allowNull: false, defaultValue: 0 })
  declare sortOrder: CreationOptional<number>;

  @Column({ type: DataType.BOOLEAN, allowNull: false, defaultValue: true })
  declare isActive: CreationOptional<boolean>;

  declare createdAt: CreationOptional<Date>;

  declare updatedAt: CreationOptional<Date>;
}

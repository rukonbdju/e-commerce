import type {
  CreationOptional,
  InferAttributes,
  InferCreationAttributes,
  NonAttribute,
} from 'sequelize';
import {
  BelongsTo,
  Column,
  DataType,
  ForeignKey,
  HasMany,
  Model,
  Table,
} from 'sequelize-typescript';
import { jsonColumn } from '../json-column';
import { AgeGroup } from './age-group.model';
import { Brand } from './brand.model';
import { Category } from './category.model';
import { ProductAttribute } from './product-attribute.model';
import { ProductImage } from './product-image.model';
import { ProductVariant } from './product-variant.model';

export const GENDERS = ['MEN', 'WOMEN', 'BOYS', 'GIRLS', 'UNISEX'] as const;
export type Gender = (typeof GENDERS)[number];

export const PRODUCT_TYPES = ['CLOTHING', 'FOOTWEAR', 'ACCESSORY'] as const;
export type ProductType = (typeof PRODUCT_TYPES)[number];

export const PRODUCT_STATUSES = ['DRAFT', 'ACTIVE', 'ARCHIVED'] as const;
export type ProductStatus = (typeof PRODUCT_STATUSES)[number];

/** A measurement table with one cell per column in every row. */
export interface SizeGuide {
  columns: string[];
  rows: string[][];
  note?: string;
}

@Table({ tableName: 'products', paranoid: true })
export class Product extends Model<InferAttributes<Product>, InferCreationAttributes<Product>> {
  @Column({ type: DataType.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true })
  declare id: CreationOptional<number>;

  @ForeignKey(() => Brand)
  @Column(DataType.BIGINT.UNSIGNED)
  declare brandId: CreationOptional<number | null>;

  @ForeignKey(() => Category)
  @Column({ type: DataType.BIGINT.UNSIGNED, allowNull: false })
  declare categoryId: number;

  @ForeignKey(() => AgeGroup)
  @Column(DataType.BIGINT.UNSIGNED)
  declare ageGroupId: CreationOptional<number | null>;

  @Column({ type: DataType.STRING(200), allowNull: false })
  declare name: string;

  @Column({ type: DataType.STRING(220), allowNull: false })
  declare slug: string;

  @Column({ type: DataType.ENUM(...GENDERS), allowNull: false })
  declare gender: Gender;

  @Column({ type: DataType.ENUM(...PRODUCT_TYPES), allowNull: false })
  declare productType: ProductType;

  @Column(DataType.STRING(500))
  declare shortDescription: CreationOptional<string | null>;

  @Column({ type: DataType.TEXT, allowNull: false })
  declare description: string;

  @Column(jsonColumn('sizeGuide', 'size_guide_json'))
  declare sizeGuide: CreationOptional<SizeGuide | null>;

  @Column({ type: DataType.DECIMAL(10, 2), allowNull: false })
  declare basePrice: number;

  @Column({ type: DataType.ENUM(...PRODUCT_STATUSES), allowNull: false, defaultValue: 'DRAFT' })
  declare status: CreationOptional<ProductStatus>;

  @Column({ type: DataType.BOOLEAN, allowNull: false, defaultValue: false })
  declare isFeatured: CreationOptional<boolean>;

  @Column({ type: DataType.DECIMAL(3, 2), allowNull: false, defaultValue: 0 })
  declare averageRating: CreationOptional<number>;

  @Column({ type: DataType.INTEGER, allowNull: false, defaultValue: 0 })
  declare reviewCount: CreationOptional<number>;

  @Column(DataType.STRING(160))
  declare metaTitle: CreationOptional<string | null>;

  @Column(DataType.STRING(320))
  declare metaDescription: CreationOptional<string | null>;

  declare createdAt: CreationOptional<Date>;

  declare updatedAt: CreationOptional<Date>;

  declare deletedAt: CreationOptional<Date | null>;

  @BelongsTo(() => Brand)
  declare brand?: NonAttribute<Brand | null>;

  @BelongsTo(() => Category)
  declare category?: NonAttribute<Category>;

  @BelongsTo(() => AgeGroup)
  declare ageGroup?: NonAttribute<AgeGroup | null>;

  @HasMany(() => ProductAttribute)
  declare attributes?: NonAttribute<ProductAttribute[]>;

  @HasMany(() => ProductImage)
  declare images?: NonAttribute<ProductImage[]>;

  @HasMany(() => ProductVariant)
  declare variants?: NonAttribute<ProductVariant[]>;
}

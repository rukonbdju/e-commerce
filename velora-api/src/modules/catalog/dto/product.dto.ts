import { OmitType, PartialType } from '@nestjs/mapped-types';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  Equals,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import {
  IsId,
  IsMoney,
  IsSlug,
  IsText,
  MayOmit,
  QueryId,
} from '../../../common/dto/field-decorators';
import { PageQueryDto } from '../../../common/pagination';
import {
  GENDERS,
  PRODUCT_STATUSES,
  PRODUCT_TYPES,
  type Gender,
  type ProductStatus,
  type ProductType,
} from '../../../database/models/product.model';
import { MAX_STOCK_CHANGE } from '../../inventory/inventory.dto';

export class ProductAttributeDto {
  @IsText(60)
  key!: string;

  @IsText(150)
  value!: string;
}

/** New products are drafts; publishing is an update, once there are variants. */
export class CreateProductDto {
  @IsText(200)
  name!: string;

  /** Made from the name when left out. */
  @MayOmit()
  @IsSlug(220)
  slug?: string;

  @IsId()
  categoryId!: number;

  @IsId()
  ageGroupId!: number;

  @IsOptional()
  @IsId()
  brandId?: number | null;

  @IsIn(GENDERS)
  gender!: Gender;

  @IsIn(PRODUCT_TYPES)
  productType!: ProductType;

  @IsOptional()
  @IsText(500)
  shortDescription?: string | null;

  @IsText(20_000) // TEXT holds 65,535 bytes and Bangla takes 3 per letter
  description!: string;

  @IsOptional()
  @IsObject()
  sizeGuide?: Record<string, unknown> | null;

  @IsMoney()
  basePrice!: number;

  @MayOmit()
  @IsBoolean()
  isFeatured?: boolean;

  @IsOptional()
  @IsText(160)
  metaTitle?: string | null;

  @IsOptional()
  @IsText(320)
  metaDescription?: string | null;

  /** Replaces every existing attribute. */
  @MayOmit()
  @IsArray()
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => ProductAttributeDto)
  attributes?: ProductAttributeDto[];
}

export class UpdateProductDto extends PartialType(CreateProductDto, {
  skipNullProperties: false,
}) {
  @MayOmit()
  @IsIn(PRODUCT_STATUSES)
  status?: ProductStatus;
}

export class ProductQueryDto extends PageQueryDto {
  /** Part of a name or SKU. */
  @MayOmit()
  @IsText(100)
  q?: string;

  @MayOmit()
  @IsIn(PRODUCT_STATUSES)
  status?: ProductStatus;

  @MayOmit()
  @QueryId()
  categoryId?: number;
}

export class CreateVariantDto {
  @IsId()
  sizeId!: number;

  @IsId()
  colorId!: number;

  @IsText(80)
  sku!: string;

  @IsMoney()
  price!: number;

  @IsOptional()
  @IsMoney()
  salePrice?: number | null;

  /** Opening stock. Later changes go through POST /admin/inventory/adjust. */
  @MayOmit()
  @IsInt()
  @Min(0)
  @Max(MAX_STOCK_CHANGE)
  stockQuantity?: number;

  @MayOmit()
  @IsInt()
  @Min(0)
  @Max(MAX_STOCK_CHANGE)
  lowStockThreshold?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1_000_000)
  weightGrams?: number | null;

  @MayOmit()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateVariantDto extends PartialType(
  OmitType(CreateVariantDto, ['stockQuantity'] as const),
  { skipNullProperties: false },
) {}

export class UpdateProductImageDto {
  /** Only true: to unset the primary image, make another one primary. */
  @MayOmit()
  @Equals(true)
  isPrimary?: true;

  @MayOmit()
  @IsInt()
  @Min(0)
  @Max(100_000)
  sortOrder?: number;

  /** Shows this image when the customer picks the color. */
  @IsOptional()
  @IsId()
  colorId?: number | null;

  @IsOptional()
  @IsText(200)
  altText?: string | null;
}

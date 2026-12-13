import { PartialType } from '@nestjs/mapped-types';
import { IsBoolean, IsIn, IsInt, IsOptional, Matches, Max, Min } from 'class-validator';
import {
  IsInstant,
  IsMoney,
  IsText,
  MayOmit,
  TransformString,
} from '../../common/dto/field-decorators';
import { DISCOUNT_TYPES, type DiscountType } from '../../database/models/coupon.model';

export class ValidateCouponDto {
  @IsText(40)
  code!: string;
}

export class CreateCouponDto {
  @TransformString((value) => value.trim().toUpperCase())
  @Matches(/^[A-Z0-9_-]{3,40}$/, {
    message: 'code must be 3 to 40 letters, digits, hyphens or underscores',
  })
  code!: string;

  @IsIn(DISCOUNT_TYPES)
  discountType!: DiscountType;

  @IsMoney()
  @Min(0.01)
  discountValue!: number;

  @MayOmit()
  @IsMoney()
  minOrderValue?: number;

  /** Only for percentages. */
  @IsOptional()
  @IsMoney()
  @Min(0.01)
  maxDiscountCap?: number | null;

  /** Null means no limit. */
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1_000_000)
  maxUses?: number | null;

  @IsInstant()
  startsAt!: Date;

  @IsInstant()
  expiresAt!: Date;

  @MayOmit()
  @IsBoolean()
  isActive?: boolean;
}

// Updates may leave any field out, but null is only for nullable fields.
export class UpdateCouponDto extends PartialType(CreateCouponDto, { skipNullProperties: false }) {}

import { PartialType } from '@nestjs/mapped-types';
import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsBoolean, IsOptional, ValidateNested } from 'class-validator';
import { IsMoney, IsText, MayOmit } from '../../common/dto/field-decorators';

export class ZoneDistrictDto {
  @IsText(60)
  division!: string;

  @IsText(60)
  district!: string;

  /** Leave out for the whole district. */
  @IsOptional()
  @IsText(100)
  area?: string | null;
}

export class CreateDeliveryZoneDto {
  @IsText(80)
  name!: string;

  @IsMoney()
  chargeBdt!: number;

  @IsOptional()
  @IsText(40)
  estimatedDays?: string | null;

  @MayOmit()
  @IsBoolean()
  isDefaultOutside?: boolean;

  @MayOmit()
  @IsBoolean()
  isActive?: boolean;

  /** Everything the zone covers: replaces the earlier list. */
  @MayOmit()
  @IsArray()
  @ArrayMaxSize(700)
  @ValidateNested({ each: true })
  @Type(() => ZoneDistrictDto)
  districts?: ZoneDistrictDto[];
}

// Updates may leave any field out, but null is only for nullable fields.
export class UpdateDeliveryZoneDto extends PartialType(CreateDeliveryZoneDto, {
  skipNullProperties: false,
}) {}

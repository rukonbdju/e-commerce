import { PartialType } from '@nestjs/mapped-types';
import { IsBoolean, IsHexColor, IsIn, IsInt, IsOptional, Length, Max, Min } from 'class-validator';
import { IsId, IsSlug, IsText, MayOmit } from '../../../common/dto/field-decorators';
import { SIZE_GROUPS, type SizeGroup } from '../../../database/models/size.model';

// Updates may leave any field out, but null is only for nullable fields.
const partial = { skipNullProperties: false };

class ActivatableDto {
  @MayOmit()
  @IsBoolean()
  isActive?: boolean;
}

export class SortableDto extends ActivatableDto {
  @MayOmit()
  @IsInt()
  @Min(0)
  @Max(100_000)
  sortOrder?: number;
}

export class CreateCategoryDto extends SortableDto {
  @IsText(100)
  name!: string;

  /** Made from the name when left out. */
  @MayOmit()
  @IsSlug(120)
  slug?: string;

  @IsOptional()
  @IsId()
  parentId?: number | null;

  @IsOptional()
  @IsText(5000)
  description?: string | null;
}
export class UpdateCategoryDto extends PartialType(CreateCategoryDto, partial) {}

export class CreateAgeGroupDto extends SortableDto {
  @IsText(60)
  name!: string;

  @MayOmit()
  @IsSlug(80)
  slug?: string;

  @IsOptional()
  @IsText(40)
  ageRangeLabel?: string | null;
}
export class UpdateAgeGroupDto extends PartialType(CreateAgeGroupDto, partial) {}

export class CreateSizeDto extends SortableDto {
  @IsText(40)
  name!: string;

  @IsIn(SIZE_GROUPS)
  sizeGroup!: SizeGroup;
}
export class UpdateSizeDto extends PartialType(CreateSizeDto, partial) {}

export class CreateColorDto extends ActivatableDto {
  @IsText(50)
  name!: string;

  @IsHexColor()
  @Length(7, 7) // #RRGGBB
  hexCode!: string;
}
export class UpdateColorDto extends PartialType(CreateColorDto, partial) {}

export class CreateBrandDto extends ActivatableDto {
  @IsText(100)
  name!: string;

  @MayOmit()
  @IsSlug(120)
  slug?: string;
}
export class UpdateBrandDto extends PartialType(CreateBrandDto, partial) {}

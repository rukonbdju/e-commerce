import { PartialType } from '@nestjs/mapped-types';
import { IsBoolean, IsOptional } from 'class-validator';
import { IsBdPhone, IsText, MayOmit } from '../../common/dto/field-decorators';

export class UpdateProfileDto {
  @MayOmit()
  @IsText(120)
  fullName?: string;

  @MayOmit()
  @IsBdPhone()
  phone?: string;
}

export class CreateAddressDto {
  /** Such as "Home". */
  @IsOptional()
  @IsText(40)
  label?: string | null;

  @IsText(120)
  recipientName!: string;

  @IsBdPhone()
  phone!: string;

  @IsText(60)
  division!: string;

  @IsText(60)
  district!: string;

  @IsText(100)
  area!: string;

  @IsText(500)
  streetAddress!: string;

  @IsOptional()
  @IsText(20)
  postalCode?: string | null;

  /** False does nothing to the current default: choose another address instead. */
  @MayOmit()
  @IsBoolean()
  isDefault?: boolean;
}

export class UpdateAddressDto extends PartialType(CreateAddressDto, {
  skipNullProperties: false,
}) {}

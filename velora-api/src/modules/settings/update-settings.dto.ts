import { IsInt, IsOptional, IsUrl, Matches, Max, MaxLength, Min } from 'class-validator';
import { IsBdPhone, IsMoney, IsText, MayOmit } from '../../common/dto/field-decorators';
import { IsAccountEmail } from '../auth/dto/field-decorators';

export class UpdateSettingsDto {
  @MayOmit()
  @IsText(100)
  storeName?: string;

  @IsOptional()
  @IsText(200)
  tagline?: string | null;

  @IsOptional()
  @IsUrl({ protocols: ['https'], require_protocol: true })
  @MaxLength(500)
  logoUrl?: string | null;

  @MayOmit()
  @Matches(/^[A-Z0-9]{1,10}$/, { message: 'orderPrefix must be 1 to 10 capital letters or digits' })
  orderPrefix?: string;

  @MayOmit()
  @IsAccountEmail()
  supportEmail?: string;

  @MayOmit()
  @IsBdPhone()
  supportPhone?: string;

  @IsOptional()
  @IsText(500)
  storeAddress?: string | null;

  @MayOmit()
  @IsMoney()
  maxCodAmount?: number;

  @MayOmit()
  @IsInt()
  @Min(1)
  @Max(1000)
  maxCodItems?: number;

  /** Null turns free delivery off. */
  @IsOptional()
  @IsMoney()
  freeDeliveryThreshold?: number | null;
}

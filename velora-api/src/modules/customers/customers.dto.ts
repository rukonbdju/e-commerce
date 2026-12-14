import { IsBdPhone, IsText, MayOmit, withCode } from '../../common/dto/field-decorators';
import { PageQueryDto } from '../../common/pagination';

export class CustomerQueryDto extends PageQueryDto {
  /** Part of a name, email or phone. */
  @MayOmit()
  @IsText(100)
  q?: string;
}

export class BlacklistQueryDto extends PageQueryDto {
  /** Part of a phone or reason. */
  @MayOmit()
  @IsText(100)
  q?: string;
}

export class BlacklistPhoneDto {
  @IsBdPhone(withCode('INVALID_BD_PHONE'))
  phone!: string;

  /** Internal: customers never see it. */
  @IsText(255)
  reason!: string;
}

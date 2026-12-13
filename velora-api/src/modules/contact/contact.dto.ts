import { IsBdPhone, IsText, MayOmit } from '../../common/dto/field-decorators';
import { IsAccountEmail } from '../auth/dto/field-decorators';

export class ContactDto {
  @IsText(120)
  name!: string;

  @IsAccountEmail()
  email!: string;

  @MayOmit()
  @IsBdPhone()
  phone?: string;

  @IsText(2000)
  message!: string;
}

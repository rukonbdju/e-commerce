import { IsBdPhone, IsPlainText, MayOmit } from '../../common/dto/field-decorators';
import { IsAccountEmail } from '../auth/dto/field-decorators';

export class ContactDto {
  @IsPlainText(120)
  name!: string;

  @IsAccountEmail()
  email!: string;

  @MayOmit()
  @IsBdPhone()
  phone?: string;

  @IsPlainText(2000)
  message!: string;
}

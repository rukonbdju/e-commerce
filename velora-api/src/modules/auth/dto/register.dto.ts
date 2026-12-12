import { IsBdPhone, IsText } from '../../../common/dto/field-decorators';
import { IsAccountEmail, IsNewPassword } from './field-decorators';

export class RegisterDto {
  @IsText(120)
  fullName!: string;

  @IsAccountEmail()
  email!: string;

  @IsBdPhone()
  phone!: string;

  @IsNewPassword()
  password!: string;
}

import { IsNotEmpty, IsString, MaxLength, ValidateBy } from 'class-validator';
import { isValidBdPhone, normalizeBdPhone } from '../../../common/utils/bd-phone.util';
import { IsAccountEmail, IsNewPassword, TransformString } from './field-decorators';

export class RegisterDto {
  @TransformString((value) => value.trim())
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  fullName!: string;

  @IsAccountEmail()
  email!: string;

  @TransformString((value) => (isValidBdPhone(value) ? normalizeBdPhone(value) : value))
  @ValidateBy({
    name: 'isBdPhone',
    validator: {
      validate: (value) => typeof value === 'string' && isValidBdPhone(value),
      defaultMessage: () => 'phone must be a Bangladesh mobile number',
    },
  })
  phone!: string;

  @IsNewPassword()
  password!: string;
}

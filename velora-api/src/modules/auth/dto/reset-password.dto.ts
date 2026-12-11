import { IsNotEmpty, IsString } from 'class-validator';
import { IsNewPassword } from './field-decorators';

export class ResetPasswordDto {
  @IsString()
  @IsNotEmpty()
  token!: string;

  @IsNewPassword()
  password!: string;
}

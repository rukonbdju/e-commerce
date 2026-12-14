import { IsNotEmpty, IsString } from 'class-validator';
import { IsNewPassword } from './field-decorators';

export class ChangePasswordDto {
  @IsString()
  @IsNotEmpty()
  currentPassword!: string;

  @IsNewPassword()
  password!: string;
}

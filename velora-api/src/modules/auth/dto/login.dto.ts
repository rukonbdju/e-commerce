import { IsNotEmpty, IsString } from 'class-validator';
import { IsAccountEmail } from './field-decorators';

export class LoginDto {
  @IsAccountEmail()
  email!: string;

  @IsString()
  @IsNotEmpty()
  password!: string;
}

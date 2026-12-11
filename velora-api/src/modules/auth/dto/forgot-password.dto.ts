import { IsAccountEmail } from './field-decorators';

export class ForgotPasswordDto {
  @IsAccountEmail()
  email!: string;
}

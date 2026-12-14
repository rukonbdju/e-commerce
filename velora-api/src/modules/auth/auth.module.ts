import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule, type JwtSignOptions } from '@nestjs/jwt';
import { MailModule } from '../mail/mail.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { RefreshCookie } from './refresh-cookie';
import { TokenService } from './token.service';

export function assertJwtSecret(secret: string | undefined): string {
  if (!secret || secret.length < 64) {
    throw new Error('JWT_ACCESS_SECRET must have at least 64 characters');
  }
  return secret;
}

@Module({
  imports: [
    MailModule,
    JwtModule.registerAsync({
      global: true, // JwtAuthGuard needs it in every module
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: assertJwtSecret(config.get<string>('JWT_ACCESS_SECRET')),
        signOptions: {
          algorithm: 'HS256',
          expiresIn: (config.get<string>('JWT_ACCESS_EXPIRES_IN') ||
            '15m') as JwtSignOptions['expiresIn'],
        },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, TokenService, RefreshCookie],
  exports: [AuthService, RefreshCookie],
})
export class AuthModule {}

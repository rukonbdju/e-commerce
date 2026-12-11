import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createTransport } from 'nodemailer';
import { MAIL_TRANSPORT, MailService, type MailTransport } from './mail.service';

@Module({
  providers: [
    MailService,
    {
      provide: MAIL_TRANSPORT,
      inject: [ConfigService],
      useFactory: (config: ConfigService): MailTransport => {
        const user = config.get<string>('SMTP_USER');
        return createTransport({
          host: config.getOrThrow<string>('SMTP_HOST'),
          port: Number(config.get<string>('SMTP_PORT') ?? 587),
          secure: config.get<string>('SMTP_SECURE') === 'true',
          auth: user ? { user, pass: config.getOrThrow<string>('SMTP_PASS') } : undefined,
        });
      },
    },
  ],
  exports: [MailService],
})
export class MailModule {}

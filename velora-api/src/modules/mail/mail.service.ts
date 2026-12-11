import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export const MAIL_TRANSPORT = 'MAIL_TRANSPORT';

export interface MailMessage {
  from: string;
  to: string;
  subject: string;
  text: string;
  html: string;
}

/** The part of a Nodemailer transport we use; tests replace it. */
export interface MailTransport {
  sendMail(message: MailMessage): Promise<unknown>;
}

const HTML_ENTITIES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (char) => HTML_ENTITIES[char] ?? '');

@Injectable()
export class MailService {
  constructor(
    @Inject(MAIL_TRANSPORT) private readonly transport: MailTransport,
    private readonly config: ConfigService,
  ) {}

  async sendPasswordReset(user: { email: string; fullName: string }, token: string): Promise<void> {
    const link = new URL('/reset-password', this.config.getOrThrow<string>('FRONTEND_URL'));
    link.searchParams.set('token', token);
    const expiry = 'This link works once and expires in 30 minutes.';
    const ignore = 'If you did not ask for this, you can ignore this email.';

    await this.transport.sendMail({
      from: this.config.getOrThrow<string>('MAIL_FROM'),
      to: user.email,
      subject: 'Reset your VELORA password',
      text: `Hi ${user.fullName},\n\nSet a new password here:\n${link.href}\n\n${expiry}\n${ignore}\n`,
      html: `<p>Hi ${escapeHtml(user.fullName)},</p>
<p><a href="${link.href}">Set a new password</a></p>
<p>${expiry}<br>${ignore}</p>`,
    });
  }
}

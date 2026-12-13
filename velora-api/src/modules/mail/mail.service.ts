import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export const MAIL_TRANSPORT = 'MAIL_TRANSPORT';

export interface MailMessage {
  from: string;
  to: string;
  replyTo?: string;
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

export interface ContactMessage {
  name: string;
  email: string;
  phone?: string;
  message: string;
}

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

  /** Sends a visitor's message to the store owner, who can reply to it directly. */
  async sendContactMessage({ name, email, phone, message }: ContactMessage): Promise<void> {
    const details = [`Name: ${name}`, `Email: ${email}`, ...(phone ? [`Phone: ${phone}`] : [])];
    await this.transport.sendMail({
      from: this.config.getOrThrow<string>('MAIL_FROM'),
      to: this.config.getOrThrow<string>('ADMIN_ALERT_EMAIL'),
      replyTo: email,
      subject: `Contact form: ${name}`,
      text: `${details.join('\n')}\n\n${message}\n`,
      html: `<p>${details.map(escapeHtml).join('<br>')}</p>
<p style="white-space: pre-line">${escapeHtml(message)}</p>`,
    });
  }
}

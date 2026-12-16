import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { formatBdt } from '../../common/utils/money.util';
import { Notification, type Order } from '../../database/models';
import type { OrderStatus } from '../../database/models/order.model';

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

/** The items, cost and address of an order loaded with its items and address. */
function orderLines(order: Order): string[][] {
  const { items = [], customerNote, subtotal, discountAmount, deliveryCharge } = order;
  const { recipientName, phone, streetAddress, area, district, postalCode, division } =
    order.address!;
  return [
    items.map(
      (item) =>
        `${item.quantity} × ${item.productNameSnapshot} (${item.sizeSnapshot}, ${item.colorSnapshot}): ${formatBdt(item.lineTotal)}`,
    ),
    [
      `Subtotal: ${formatBdt(subtotal)}`,
      ...(discountAmount > 0 ? [`Discount: -${formatBdt(discountAmount)}`] : []),
      `Delivery: ${deliveryCharge > 0 ? formatBdt(deliveryCharge) : 'Free'}`,
      `Total to pay in cash on delivery: ${formatBdt(order.totalPayable)} (VAT included)`,
    ],
    [
      `Deliver to: ${recipientName}, ${phone}`,
      [streetAddress, area, district, postalCode, division].filter(Boolean).join(', '),
      ...(customerNote ? [`Note: ${customerNote}`] : []),
    ],
  ];
}

/** The subject's ending and the message for each status an order can move to. */
const STATUS_TEXT: Record<Exclude<OrderStatus, 'PENDING'>, [ending: string, message: string]> = {
  CONFIRMED: ['is confirmed', 'Your order is confirmed. We will pack it soon.'],
  PROCESSING: ['is being packed', 'We are packing your order.'],
  SHIPPED: ['is on its way', 'Your order is on its way. Please keep the cash ready.'],
  DELIVERED: ['was delivered', 'Your order was delivered. Thank you for shopping with us.'],
  CANCELLED: ['was cancelled', 'Your order was cancelled. You have nothing to pay.'],
  FAILED_DELIVERY: [
    'could not be delivered',
    'Our courier could not deliver your order, so it is coming back to us. Contact us if you still want it.',
  ],
  RETURNED: ['was returned', 'We received your returned order.'],
};

/** Each inner list becomes a paragraph. */
const toBody = (paragraphs: string[][]) => ({
  text: `${paragraphs.map((lines) => lines.join('\n')).join('\n\n')}\n`,
  html: paragraphs.map((lines) => `<p>${lines.map(escapeHtml).join('<br>')}</p>`).join('\n'),
});

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  constructor(
    @Inject(MAIL_TRANSPORT) private readonly transport: MailTransport,
    private readonly config: ConfigService,
  ) {}

  async sendPasswordReset(user: { email: string; fullName: string }, token: string): Promise<void> {
    const link = new URL('/reset-password', this.config.getOrThrow<string>('FRONTEND_URL'));
    link.searchParams.set('token', token);
    const expiry = 'This link works once and expires in 30 minutes.';
    const ignore = 'If you did not ask for this, you can ignore this email.';

    await this.send('PASSWORD_RESET', {
      from: this.config.getOrThrow<string>('MAIL_FROM'),
      to: user.email,
      subject: 'Reset your VELORA password',
      text: `Hi ${user.fullName},\n\nSet a new password here:\n${link.href}\n\n${expiry}\n${ignore}\n`,
      html: `<p>Hi ${escapeHtml(user.fullName)},</p>
<p><a href="${link.href}">Set a new password</a></p>
<p>${expiry}<br>${ignore}</p>`,
    });
  }

  orderConfirmation(order: Order, to: string): MailMessage {
    return {
      from: this.config.getOrThrow<string>('MAIL_FROM'),
      to,
      subject: `We received your order ${order.orderNumber}`,
      ...toBody([
        [`Hi ${order.address!.recipientName},`],
        [`Thank you for your order ${order.orderNumber}. We will confirm it soon.`],
        ...orderLines(order),
      ]),
    };
  }

  orderStatusUpdate(order: Order, status: OrderStatus, to: string): MailMessage {
    if (status === 'PENDING') throw new Error('New orders get orderConfirmation');
    const { orderNumber, courierName, trackingCode } = order;
    const [ending, message] = STATUS_TEXT[status];
    const courier = [
      ...(courierName ? [`Courier: ${courierName}`] : []),
      ...(trackingCode ? [`Tracking code: ${trackingCode}`] : []),
    ];
    return {
      from: this.config.getOrThrow<string>('MAIL_FROM'),
      to,
      subject: `Your order ${orderNumber} ${ending}`,
      ...toBody([
        [`Hi ${order.address!.recipientName},`],
        [`Order ${orderNumber}`, message],
        ...(status === 'SHIPPED'
          ? [...(courier.length ? [courier] : []), ...orderLines(order)]
          : []),
      ]),
    };
  }

  newOrderAlert(order: Order): MailMessage {
    return {
      from: this.config.getOrThrow<string>('MAIL_FROM'),
      to: this.config.getOrThrow<string>('ADMIN_ALERT_EMAIL'),
      subject: `New order ${order.orderNumber}: ${formatBdt(order.totalPayable)}`,
      ...toBody([[`New order ${order.orderNumber}`], ...orderLines(order)]),
    };
  }

  /** Sends an email and records the outcome in `notifications`. Throws if it was not sent. */
  async send(templateType: string, message: MailMessage, orderId?: number): Promise<void> {
    const record = async (status: 'SENT' | 'FAILED', errorMessage: string | null) => {
      const { to: recipientEmail, subject } = message;
      try {
        await Notification.create({
          orderId,
          recipientEmail,
          templateType,
          subject,
          status,
          errorMessage,
        });
      } catch (error) {
        this.logger.error(`Could not record a ${templateType} email`, error); // it may be sent
      }
    };

    try {
      await this.transport.sendMail(message);
    } catch (error) {
      await record('FAILED', error instanceof Error ? error.message : String(error));
      throw error;
    }
    await record('SENT', null);
  }

  /** Sends a visitor's message to the store owner, who can reply to it directly. */
  async sendContactMessage({ name, email, phone, message }: ContactMessage): Promise<void> {
    const details = [`Name: ${name}`, `Email: ${email}`, ...(phone ? [`Phone: ${phone}`] : [])];
    await this.send('CONTACT_MESSAGE', {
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

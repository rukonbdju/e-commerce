import { Injectable, Logger } from '@nestjs/common';
import { Notification, Order, OrderAddress, OrderItem, User } from '../../database/models';
import { MailService, type MailMessage } from '../mail/mail.service';

/** Emails about orders. A failure is recorded in `notifications` and never reaches the caller. */
@Injectable()
export class OrderNotificationsService {
  private readonly logger = new Logger(OrderNotificationsService.name);

  constructor(private readonly mail: MailService) {}

  /** Call after the commit. Returns at once, so a slow mail server can't delay the response. */
  orderPlaced(orderId: number): void {
    this.sendForNewOrder(orderId).catch((error: unknown) => this.logFailure(orderId, error));
  }

  private async sendForNewOrder(orderId: number): Promise<void> {
    const order = await Order.findByPk(orderId, {
      include: [OrderItem, OrderAddress, User],
      order: [['items', 'id', 'ASC']],
      rejectOnEmpty: true,
    });
    const email = order.guestEmail ?? order.user?.email;
    const results = await Promise.allSettled([
      this.send(orderId, 'NEW_ORDER_ALERT', () => this.mail.newOrderAlert(order)),
      email &&
        this.send(orderId, 'ORDER_CONFIRMATION', () => this.mail.orderConfirmation(order, email)),
    ]);
    for (const result of results) {
      if (result.status === 'rejected') this.logFailure(orderId, result.reason);
    }
  }

  private async send(
    orderId: number,
    templateType: string,
    write: () => MailMessage,
  ): Promise<void> {
    const mail = write();
    let errorMessage: string | null = null;
    try {
      await this.mail.send(mail);
    } catch (error) {
      errorMessage = error instanceof Error ? error.message : String(error);
      this.logFailure(orderId, error);
    }
    await Notification.create({
      orderId,
      recipientEmail: mail.to,
      templateType,
      subject: mail.subject,
      status: errorMessage === null ? 'SENT' : 'FAILED',
      errorMessage,
    });
  }

  private logFailure(orderId: number, error: unknown): void {
    this.logger.error(`Could not send an email about order ${orderId}`, error);
  }
}

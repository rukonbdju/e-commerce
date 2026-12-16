import { Injectable, Logger } from '@nestjs/common';
import { Order, OrderAddress, OrderItem, User } from '../../database/models';
import type { OrderStatus } from '../../database/models/order.model';
import { MailService } from '../mail/mail.service';

/** Emails about orders. A failure is recorded in `notifications` and never reaches the caller. */
@Injectable()
export class OrderNotificationsService {
  private readonly logger = new Logger(OrderNotificationsService.name);

  constructor(private readonly mail: MailService) {}

  /** Call after the commit. Returns at once, so a slow mail server can't delay the response. */
  orderPlaced(orderId: number): void {
    this.sendForNewOrder(orderId).catch((error: unknown) => this.logFailure(orderId, error));
  }

  /** Tells the customer, if we have an email address. Call after the commit, as above. */
  statusChanged(orderId: number, status: OrderStatus): void {
    this.sendForStatus(orderId, status).catch((error: unknown) => this.logFailure(orderId, error));
  }

  private async load(orderId: number) {
    const order = await Order.findByPk(orderId, {
      include: [OrderItem, OrderAddress, User],
      order: [['items', 'id', 'ASC']],
      rejectOnEmpty: true,
    });
    return { order, email: order.guestEmail ?? order.user?.email };
  }

  /** Takes the status, because the order may have moved on by now. */
  private async sendForStatus(orderId: number, status: OrderStatus): Promise<void> {
    const { order, email } = await this.load(orderId);
    if (!email) return;
    await this.mail.send(
      `ORDER_${status}`,
      this.mail.orderStatusUpdate(order, status, email),
      orderId,
    );
  }

  private async sendForNewOrder(orderId: number): Promise<void> {
    const { order, email } = await this.load(orderId);
    const results = await Promise.allSettled([
      this.sendAlert(order),
      email &&
        this.mail.send('ORDER_CONFIRMATION', this.mail.orderConfirmation(order, email), orderId),
    ]);
    for (const result of results) {
      if (result.status === 'rejected') this.logFailure(orderId, result.reason);
    }
  }

  /** Async, so a missing ADMIN_ALERT_EMAIL doesn't stop the customer's email. */
  private async sendAlert(order: Order): Promise<void> {
    await this.mail.send('NEW_ORDER_ALERT', this.mail.newOrderAlert(order), order.id);
  }

  private logFailure(orderId: number, error: unknown): void {
    this.logger.error(`Could not send an email about order ${orderId}`, error);
  }
}

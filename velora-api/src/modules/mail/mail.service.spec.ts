import { ConfigService } from '@nestjs/config';
import { Notification, type Order } from '../../database/models';
import { MailService, type MailMessage } from './mail.service';

describe('MailService', () => {
  const sendMail = jest.fn<Promise<unknown>, [MailMessage]>().mockResolvedValue({});
  const config = new ConfigService({
    MAIL_FROM: 'VELORA <no-reply@shop.test>',
    FRONTEND_URL: 'https://shop.test',
  });

  beforeAll(() => {
    jest.spyOn(Notification, 'create').mockResolvedValue(undefined); // there is no database
  });
  afterAll(() => jest.restoreAllMocks());

  it('sends the reset link, escaping the name', async () => {
    await new MailService({ sendMail }, config).sendPasswordReset(
      { email: 'a@b.test', fullName: '<b>Rahim</b>' },
      'tok_en-1',
    );
    const mail = sendMail.mock.calls[0]![0];
    expect(mail).toMatchObject({ from: 'VELORA <no-reply@shop.test>', to: 'a@b.test' });
    for (const content of [mail.text, mail.html]) {
      expect(content).toContain('https://shop.test/reset-password?token=tok_en-1');
      expect(content).toContain('30 minutes');
    }
    expect(mail.html).toContain('&lt;b&gt;Rahim');
    expect(mail.html).not.toContain('<b>Rahim');
  });

  describe('orders', () => {
    const service = new MailService(
      { sendMail },
      new ConfigService({ MAIL_FROM: 'shop@shop.test', ADMIN_ALERT_EMAIL: 'owner@shop.test' }),
    );
    const order = {
      orderNumber: 'VLR-20261211-0001',
      subtotal: 6900,
      discountAmount: 690,
      deliveryCharge: 0,
      totalPayable: 6210,
      customerNote: '<i>Call first</i>',
      items: [
        {
          quantity: 2,
          productNameSnapshot: 'Air Runner',
          sizeSnapshot: 'EU 30',
          colorSnapshot: 'Black',
          lineTotal: 6900,
        },
      ],
      address: {
        recipientName: '<b>Farhana</b>',
        phone: '01712345678',
        streetAddress: 'House 14',
        area: 'Dhanmondi',
        district: 'Dhaka',
        postalCode: null,
        division: 'Dhaka',
      },
    } as unknown as Order;

    it('shows the customer what to pay, escaping their text', () => {
      const { to, subject, text, html } = service.orderConfirmation(order, 'a@b.test');
      expect(to).toBe('a@b.test');
      expect(subject).toContain('VLR-20261211-0001');
      expect(text).toContain('2 × Air Runner (EU 30, Black): ৳6,900');
      expect(text).toContain('Discount: -৳690\nDelivery: Free\n');
      expect(text).toContain('cash on delivery: ৳6,210');
      expect(text).toContain('House 14, Dhanmondi, Dhaka, Dhaka');
      expect(html).toContain('&lt;b&gt;Farhana');
      expect(html).not.toMatch(/<[bi]>/);
    });

    it('tells the customer about a new status, with the courier once shipped', () => {
      const courier = { courierName: 'Steadfast <b>', trackingCode: 'SF-1' };
      const shipped = { ...order, ...courier } as Order;
      const mail = service.orderStatusUpdate(shipped, 'SHIPPED', 'a@b.test');
      expect(mail).toMatchObject({
        to: 'a@b.test',
        subject: 'Your order VLR-20261211-0001 is on its way',
      });
      expect(mail.text).toContain('Courier: Steadfast <b>\nTracking code: SF-1');
      expect(mail.text).toContain('cash on delivery: ৳6,210');
      expect(mail.html).not.toContain('<b>');

      const cancelled = service.orderStatusUpdate(shipped, 'CANCELLED', 'a@b.test');
      expect(cancelled.text).toContain('was cancelled');
      expect(cancelled.text).not.toContain('SF-1');
    });

    it('alerts the store owner', () => {
      const plain = { ...order, discountAmount: 0, deliveryCharge: 80 } as Order;
      const alert = service.newOrderAlert(plain);
      expect(alert).toMatchObject({
        to: 'owner@shop.test',
        subject: 'New order VLR-20261211-0001: ৳6,210',
      });
      expect(alert.text).toContain('Delivery: ৳80');
      expect(alert.text).not.toContain('Discount');
    });
  });
});

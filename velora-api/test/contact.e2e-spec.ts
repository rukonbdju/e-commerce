import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { Notification } from '../src/database/models';
import type { MailMessage } from '../src/modules/mail/mail.service';
import { createTestApp, getSequelize, truncateTables } from './test-utils';

describe('Contact form and rate limits', () => {
  const sendMail = jest.fn<Promise<unknown>, [MailMessage]>();
  let app: NestExpressApplication;
  let ip = 0;

  beforeAll(async () => {
    app = await createTestApp({ sendMail });
  });
  beforeEach(async () => {
    await truncateTables(getSequelize(app));
    ip += 1;
    sendMail.mockReset().mockResolvedValue({});
  });
  afterAll(() => app?.close());

  const valid = {
    name: 'Farhana',
    email: 'farhana@example.com',
    message: 'Is "EU 30" <3 back & in stock?',
  };
  const post = (body: object) =>
    request(app.getHttpServer())
      .post('/api/v1/contact')
      .set('X-Forwarded-For', `10.9.0.${ip}`)
      .send(body);

  it('emails the store owner, with replies going to the visitor', async () => {
    await post({ ...valid, phone: '+8801712345678' }).expect(201);
    const mail = sendMail.mock.calls[0]![0];
    expect(mail).toMatchObject({ to: 'owner@example.com', replyTo: valid.email });
    expect(mail.text).toContain(valid.message);
    expect(mail.text).toContain('Farhana');
    expect(mail.html).toContain('&quot;EU 30&quot; &lt;3 back &amp; in stock');
    expect(await Notification.findAll()).toMatchObject([
      {
        orderId: null,
        recipientEmail: 'owner@example.com',
        templateType: 'CONTACT_MESSAGE',
        subject: 'Contact form: Farhana',
        status: 'SENT',
      },
    ]);
  });

  it.each([{ email: 'nope' }, { message: ' ' }, { name: '' }, { phone: '123' }])(
    'rejects %j',
    async (change) => {
      await post({ ...valid, ...change }).expect(400);
      expect(sendMail).not.toHaveBeenCalled();
    },
  );

  it('says so when the email cannot be sent', async () => {
    sendMail.mockRejectedValue(new Error('SMTP down'));
    const response = await post(valid).expect(502);
    expect(response.body).toMatchObject({ error: { code: 'EMAIL_FAILED' } });
    expect(await Notification.findAll()).toMatchObject([
      { templateType: 'CONTACT_MESSAGE', status: 'FAILED', errorMessage: 'SMTP down' },
    ]);
  });

  it('allows three messages per visitor', async () => {
    for (let sent = 0; sent < 3; sent += 1) await post(valid).expect(201);
    await post(valid).expect(429);
  });

  it('limits visitors to 100 reads a minute, but not the web server', async () => {
    const statuses = async (headers: Record<string, string>) => {
      const seen = new Set<number>();
      for (let count = 0; count < 101; count += 1) {
        const { status } = await request(app.getHttpServer())
          .get('/api/v1/products/missing')
          .set({ 'X-Forwarded-For': `10.9.1.${ip}`, ...headers });
        seen.add(status);
      }
      return [...seen];
    };
    expect(await statuses({ 'X-Web-Secret': 'test-only-web-secret' })).toEqual([404]);
    expect(await statuses({})).toEqual([404, 429]);
  });
});

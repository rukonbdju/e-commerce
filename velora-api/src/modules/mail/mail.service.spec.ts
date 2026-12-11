import { ConfigService } from '@nestjs/config';
import { MailService, type MailMessage } from './mail.service';

describe('MailService', () => {
  const sendMail = jest.fn<Promise<unknown>, [MailMessage]>().mockResolvedValue({});
  const config = new ConfigService({
    MAIL_FROM: 'VELORA <no-reply@shop.test>',
    FRONTEND_URL: 'https://shop.test',
  });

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
});

import { Body, Controller, Logger, Post } from '@nestjs/common';
import { apiError } from '../../common/api-error';
import { LimitPer15Min } from '../../common/decorators/limit.decorator';
import { MailService } from '../mail/mail.service';
import { ContactDto } from './contact.dto';

@Controller('contact')
export class ContactController {
  private readonly logger = new Logger(ContactController.name);

  constructor(private readonly mail: MailService) {}

  @Post()
  @LimitPer15Min(3)
  async send(@Body() dto: ContactDto): Promise<{ sent: true }> {
    try {
      await this.mail.sendContactMessage(dto);
    } catch (error) {
      this.logger.error('Could not email a contact message', error);
      throw apiError(
        502,
        'EMAIL_FAILED',
        'We could not send your message. Please call or email us instead.',
      );
    }
    return { sent: true };
  }
}

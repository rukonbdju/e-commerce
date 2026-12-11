import { Controller, Get, Logger, ServiceUnavailableException } from '@nestjs/common';
import { InjectConnection } from '@nestjs/sequelize';
import { SkipThrottle } from '@nestjs/throttler';
import { Sequelize } from 'sequelize-typescript';
import { RawResponse } from '../../common/decorators/raw-response.decorator';

@SkipThrottle()
@RawResponse()
@Controller('health')
export class HealthController {
  private readonly logger = new Logger(HealthController.name);

  constructor(@InjectConnection() private readonly sequelize: Sequelize) {}

  @Get()
  async check(): Promise<{ status: 'ok'; database: 'connected' }> {
    try {
      await this.sequelize.query('SELECT 1');
    } catch (error) {
      this.logger.error('Database check failed', error instanceof Error ? error.stack : error);
      throw new ServiceUnavailableException({ status: 'error', database: 'disconnected' });
    }
    return { status: 'ok', database: 'connected' };
  }
}

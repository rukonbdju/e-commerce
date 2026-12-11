import { Logger, ServiceUnavailableException } from '@nestjs/common';
import type { Sequelize } from 'sequelize-typescript';
import { HealthController } from './health.controller';

describe('HealthController', () => {
  const query = jest.fn();
  const controller = new HealthController({ query } as unknown as Sequelize);

  it('reports ok when the database answers', async () => {
    query.mockResolvedValueOnce([]);
    await expect(controller.check()).resolves.toEqual({ status: 'ok', database: 'connected' });
    expect(query).toHaveBeenCalledWith('SELECT 1');
  });

  it('reports 503 without leaking the database error', async () => {
    const log = jest.spyOn(Logger.prototype, 'error').mockImplementation();
    query.mockRejectedValueOnce(new Error("Access denied for user 'velora_user'"));
    const error: unknown = await controller.check().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ServiceUnavailableException);
    expect((error as ServiceUnavailableException).getResponse()).toEqual({
      status: 'error',
      database: 'disconnected',
    });
    expect(log).toHaveBeenCalled();
  });
});

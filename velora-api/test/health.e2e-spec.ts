import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { createTestApp } from './test-utils';

describe('GET /api/v1/health', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(() => app?.close());

  it('returns 200 with the database connected', () =>
    request(app.getHttpServer())
      .get('/api/v1/health')
      .expect(200, { status: 'ok', database: 'connected' }));

  it('is not served outside the prefix', () =>
    request(app.getHttpServer()).get('/health').expect(404));
});

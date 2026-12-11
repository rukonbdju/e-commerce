import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import { apiError } from './common/api-error';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { frontendOrigin } from './common/guards/origin.guard';
import { TransformResponseInterceptor } from './common/interceptors/transform-response.interceptor';

/** Shared by main.ts and e2e tests so both run the same app. */
export function configureApp(app: NestExpressApplication): void {
  app.set('trust proxy', 1); // Plesk's Nginx: gives rate limiting the visitor's real IP
  app.setGlobalPrefix('api/v1');
  app.enableCors({ origin: frontendOrigin(app.get(ConfigService)), credentials: true });
  app.use(cookieParser());
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      exceptionFactory: (errors) =>
        apiError(
          400,
          'VALIDATION_ERROR',
          'Please check the highlighted fields.',
          errors.map(({ property, constraints }) => ({
            field: property,
            messages: Object.values(constraints ?? {}),
          })),
        ),
    }),
  );
  app.useGlobalInterceptors(new TransformResponseInterceptor(app.get(Reflector)));
  app.useGlobalFilters(new AllExceptionsFilter());
  app.enableShutdownHooks();
}

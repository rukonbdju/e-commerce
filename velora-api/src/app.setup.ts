import { ValidationPipe, type ValidationError } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { apiError } from './common/api-error';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { frontendOrigin } from './common/guards/origin.guard';
import { TransformResponseInterceptor } from './common/interceptors/transform-response.interceptor';

/** One entry per invalid field, with nested ones named like `attributes.0.value`. */
function fieldErrors(errors: ValidationError[], prefix = ''): object[] {
  return errors.flatMap(({ property, constraints, children = [] }) => {
    const field = prefix + property;
    const own = constraints ? [{ field, messages: Object.values(constraints) }] : [];
    return [...own, ...fieldErrors(children, `${field}.`)];
  });
}

/** The code a field asked for with `withCode`, if nothing else is wrong. */
function errorCode(errors: ValidationError[]): string {
  const [first, ...others] = errors;
  const contexts = Object.values(first?.contexts ?? {}) as { code?: string }[];
  return (others.length === 0 && contexts[0]?.code) || 'VALIDATION_ERROR';
}

/** Shared by main.ts and e2e tests so both run the same app. */
export function configureApp(app: NestExpressApplication): void {
  app.set('trust proxy', 1); // Plesk's Nginx: gives rate limiting the visitor's real IP
  app.setGlobalPrefix('api/v1');
  app.use(
    helmet({
      // Only JSON, CSV and the like come from here, so a browser need not load anything.
      contentSecurityPolicy: {
        useDefaults: false,
        directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] },
      },
      strictTransportSecurity: { maxAge: 31_536_000, includeSubDomains: true },
      frameguard: { action: 'deny' },
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    }),
  );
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
          errorCode(errors),
          'Please check the highlighted fields.',
          fieldErrors(errors),
        ),
    }),
  );
  app.useGlobalInterceptors(new TransformResponseInterceptor(app.get(Reflector)));
  app.useGlobalFilters(new AllExceptionsFilter());
  app.enableShutdownHooks();
}

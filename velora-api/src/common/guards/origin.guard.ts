import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';
import { apiError } from '../api-error';

export function frontendOrigin(config: ConfigService): string {
  return new URL(config.getOrThrow<string>('FRONTEND_URL')).origin;
}

/** CSRF protection for routes authenticated by cookie. */
@Injectable()
export class OriginGuard implements CanActivate {
  private readonly origin: string;

  constructor(config: ConfigService) {
    this.origin = frontendOrigin(config);
  }

  canActivate(context: ExecutionContext): boolean {
    if (context.switchToHttp().getRequest<Request>().headers.origin !== this.origin) {
      throw apiError(403, 'INVALID_ORIGIN', 'This request is not allowed from here.');
    }
    return true;
  }
}

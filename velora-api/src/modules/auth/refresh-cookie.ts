import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { CookieOptions, Response } from 'express';

export const REFRESH_COOKIE = 'velora_rt';
export const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export function refreshCookieOptions(
  nodeEnv: string | undefined,
  domain: string | undefined,
): CookieOptions {
  return {
    httpOnly: true,
    // Plain HTTP only where it is known to be local, so a missing NODE_ENV stays safe.
    secure: nodeEnv !== 'development' && nodeEnv !== 'test',
    sameSite: 'lax',
    path: '/api/v1/auth',
    ...(domain && domain !== 'localhost' ? { domain } : {}),
  };
}

@Injectable()
export class RefreshCookie {
  private readonly options: CookieOptions;

  constructor(config: ConfigService) {
    this.options = refreshCookieOptions(
      config.get<string>('NODE_ENV'),
      config.get<string>('COOKIE_DOMAIN'),
    );
  }

  set(res: Response, token: string): void {
    res.cookie(REFRESH_COOKIE, token, { ...this.options, maxAge: REFRESH_TTL_MS });
  }

  clear(res: Response): void {
    res.clearCookie(REFRESH_COOKIE, this.options);
  }
}

import type { CookieOptions } from 'express';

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

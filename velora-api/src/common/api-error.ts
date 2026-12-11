import { HttpException } from '@nestjs/common';

/** An error whose code the web app can rely on. AllExceptionsFilter adds the envelope. */
export function apiError(
  status: number,
  code: string,
  message: string,
  details: unknown[] = [],
): HttpException {
  return new HttpException({ code, message, details }, status);
}

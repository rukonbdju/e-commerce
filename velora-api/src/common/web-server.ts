import { createHash, timingSafeEqual } from 'node:crypto';
import type { Request } from 'express';

const digest = (text: string) => createHash('sha256').update(text).digest();

/**
 * Whether velora-web is fetching data to render a page. All its visitors share one IP address,
 * so these requests are not rate limited.
 */
export function isWebServerRead(
  { method, headers }: Pick<Request, 'method' | 'headers'>,
  secret: string | undefined,
): boolean {
  const sent = headers['x-web-secret'];
  return (
    method === 'GET' &&
    Boolean(secret) &&
    typeof sent === 'string' &&
    timingSafeEqual(digest(sent), digest(secret!))
  );
}

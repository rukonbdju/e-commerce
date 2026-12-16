// Used by next.config.ts, so it cannot import with `@/`.

interface Policy {
  apiUrl: string;
  imageUrl: string | undefined;
  development?: boolean;
}

/**
 * Inline scripts are allowed because Next puts them in every page, and cached pages cannot
 * carry a nonce, which has to be new for each request.
 */
export function contentSecurityPolicy({ apiUrl, imageUrl, development = false }: Policy): string {
  const images = new Set(['https://ik.imagekit.io']);
  if (imageUrl) images.add(new URL(imageUrl).origin);
  return [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${development ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: ${[...images].join(' ')}`,
    `connect-src 'self' ${new URL(apiUrl).origin}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ');
}

export const securityHeaders = (policy: Policy) =>
  Object.entries({
    'Content-Security-Policy': contentSecurityPolicy(policy),
    'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
  }).map(([key, value]) => ({ key, value }));

import { describe, expect, it } from 'vitest';
import { contentSecurityPolicy } from './security-headers';

const directives = (policy: string) =>
  Object.fromEntries(
    policy.split('; ').map((directive) => {
      const [name, ...sources] = directive.split(' ');
      return [name, sources];
    }),
  ) as Record<string, string[]>;

describe('contentSecurityPolicy', () => {
  const production = directives(
    contentSecurityPolicy({
      apiUrl: 'https://api.velora.test/api/v1',
      imageUrl: 'https://ik.imagekit.io/velora',
    }),
  );

  it('allows only our own content, the API and ImageKit', () => {
    expect(production).toMatchObject({
      'default-src': ["'self'"],
      'connect-src': ["'self'", 'https://api.velora.test'],
      'img-src': ["'self'", 'data:', 'https://ik.imagekit.io'],
      'frame-ancestors': ["'none'"],
      'object-src': ["'none'"],
    });
  });

  it('allows eval only in development, where React needs it', () => {
    expect(production['script-src']).not.toContain("'unsafe-eval'");
    const development = contentSecurityPolicy({
      apiUrl: 'http://localhost:3001/api/v1',
      imageUrl: undefined,
      development: true,
    });
    expect(directives(development)['script-src']).toContain("'unsafe-eval'");
  });
});

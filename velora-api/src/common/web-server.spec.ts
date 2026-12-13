import { isWebServerRead } from './web-server';

describe('isWebServerRead', () => {
  const read = (sent?: string, method = 'GET') => ({ method, headers: { 'x-web-secret': sent } });

  it('accepts reads with the secret', () => {
    expect(isWebServerRead(read('s3cret'), 's3cret')).toBe(true);
  });

  it.each([
    ['another secret', read('wrong'), 's3cret'],
    ['no header', read(), 's3cret'],
    ['writes', read('s3cret', 'POST'), 's3cret'],
    ['an empty secret', read(''), ''],
    ['an unset secret', read(''), undefined],
  ])('refuses %s', (_case, request, secret) => {
    expect(isWebServerRead(request, secret)).toBe(false);
  });
});

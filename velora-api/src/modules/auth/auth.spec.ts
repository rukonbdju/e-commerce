import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { assertJwtSecret } from './auth.module';
import { RegisterDto } from './dto/register.dto';
import { refreshCookieOptions } from './refresh-cookie';

describe('refresh cookie', () => {
  it('is HttpOnly, Lax and limited to the auth routes', () => {
    expect(refreshCookieOptions('production', '.shop.test')).toEqual({
      httpOnly: true,
      secure: true,
      sameSite: 'lax',
      path: '/api/v1/auth',
      domain: '.shop.test',
    });
  });

  it.each([
    ['development', false],
    ['test', false],
    ['staging', true],
    [undefined, true],
  ])('with NODE_ENV %p has Secure = %p', (env, secure) => {
    expect(refreshCookieOptions(env, undefined).secure).toBe(secure);
  });

  it.each(['localhost', '', undefined])('has no domain for %p', (domain) => {
    expect(refreshCookieOptions('test', domain)).not.toHaveProperty('domain');
  });
});

describe('JWT secret', () => {
  it('must have at least 64 characters', () => {
    expect(assertJwtSecret('a'.repeat(64))).toHaveLength(64);
    expect(() => assertJwtSecret('a'.repeat(63))).toThrow(/JWT_ACCESS_SECRET/);
    expect(() => assertJwtSecret(undefined)).toThrow(/JWT_ACCESS_SECRET/);
  });
});

describe('RegisterDto', () => {
  const valid = {
    fullName: ' Rahim Uddin ',
    email: ' Rahim@Example.com ',
    phone: '+8801712345678',
    password: 'Password123',
  };
  const invalidFields = (override: object) =>
    validateSync(plainToInstance(RegisterDto, { ...valid, ...override })).map((e) => e.property);

  it('normalizes its fields', () => {
    expect(invalidFields({})).toEqual([]);
    expect(plainToInstance(RegisterDto, valid)).toEqual({
      fullName: 'Rahim Uddin',
      email: 'rahim@example.com',
      phone: '01712345678',
      password: 'Password123',
    });
  });

  it.each([
    'Pass123', // 7 characters
    'password',
    '12345678',
    `a1${'x'.repeat(71)}`, // 73 bytes
    `a1${'ক'.repeat(24)}`, // 74 bytes in 26 characters
    12345678,
    undefined,
  ])('rejects password %p', (password) => {
    expect(invalidFields({ password })).toEqual(['password']);
  });

  it.each([
    ['email', 'nope'],
    ['email', 5],
    ['phone', '01112345678'],
    ['phone', null],
    ['fullName', '   '],
    ['fullName', 'x'.repeat(121)],
  ])('rejects %s %p', (field, value) => {
    expect(invalidFields({ [field]: value })).toEqual([field]);
  });
});

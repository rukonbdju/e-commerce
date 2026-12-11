import type { ExecutionContext, HttpException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Roles } from '../decorators/roles.decorator';
import { JwtAuthGuard } from './jwt-auth.guard';
import { OriginGuard } from './origin.guard';
import { RolesGuard } from './roles.guard';

const secret = 's'.repeat(64);
const jwt = new JwtService({ secret });

class Routes {
  @Roles('ADMIN')
  admin(this: void): void {}
  open(this: void): void {}
}

/** The HTTP status a guard rejects with. */
function rejection(fn: () => unknown): number | undefined {
  try {
    fn();
  } catch (error) {
    return (error as HttpException).getStatus();
  }
  return undefined;
}

function context(req: object, handler: () => void = Routes.prototype.open): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => req }),
    getHandler: () => handler,
    getClass: () => Routes,
  } as unknown as ExecutionContext;
}

describe('JwtAuthGuard', () => {
  const guard = new JwtAuthGuard(jwt);
  const bearer = (authorization?: string) => ({ headers: { authorization } });

  it('puts the user on the request', async () => {
    const req = bearer(`Bearer ${jwt.sign({ sub: 7, role: 'CUSTOMER' })}`);
    await expect(guard.canActivate(context(req))).resolves.toBe(true);
    expect(req).toHaveProperty('user', { id: 7, role: 'CUSTOMER' });
  });

  const payload = { sub: 7, role: 'ADMIN' };
  it.each([
    ['missing', undefined],
    ['not a bearer', `Basic ${jwt.sign(payload)}`],
    ['garbage', 'Bearer abc'],
    ['expired', `Bearer ${jwt.sign(payload, { expiresIn: -1 })}`],
    ['signed with another secret', `Bearer ${jwt.sign(payload, { secret: 'x'.repeat(64) })}`],
    ['signed with another algorithm', `Bearer ${jwt.sign(payload, { algorithm: 'HS512' })}`],
    ['unsigned', `Bearer ${jwt.sign(payload, { algorithm: 'none', secret: '' })}`],
  ])('rejects a token that is %s', async (_name, header) => {
    await expect(guard.canActivate(context(bearer(header)))).rejects.toMatchObject({ status: 401 });
  });
});

describe('RolesGuard', () => {
  const guard = new RolesGuard(new Reflector());
  const run = (user: object | undefined, handler: () => void) => () =>
    guard.canActivate(context({ user }, handler));
  const { admin, open } = Routes.prototype;

  it('lets only the listed roles through', () => {
    expect(run({ id: 1, role: 'ADMIN' }, admin)()).toBe(true);
    expect(rejection(run({ id: 1, role: 'CUSTOMER' }, admin))).toBe(403);
    expect(rejection(run(undefined, admin))).toBe(403);
  });

  it('ignores routes without roles', () => {
    expect(run({ id: 1, role: 'CUSTOMER' }, open)()).toBe(true);
  });
});

describe('OriginGuard', () => {
  const guard = new OriginGuard(new ConfigService({ FRONTEND_URL: 'https://shop.test/' }));
  const run = (origin?: string) => () => guard.canActivate(context({ headers: { origin } }));

  it('accepts the storefront', () => {
    expect(run('https://shop.test')()).toBe(true);
  });

  it.each([
    undefined,
    'null',
    'https://evil.test',
    'https://shop.test.evil.test',
    'http://shop.test',
  ])('rejects %p', (origin) => {
    expect(rejection(run(origin))).toBe(403);
  });
});

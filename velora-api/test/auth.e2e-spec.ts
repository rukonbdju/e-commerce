import { Controller, Get, UseGuards } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { compare } from 'bcryptjs';
import { createHash } from 'node:crypto';
import request from 'supertest';
import { CurrentUser, type AuthUser } from '../src/common/decorators/current-user.decorator';
import { Roles } from '../src/common/decorators/roles.decorator';
import { JwtAuthGuard } from '../src/common/guards/jwt-auth.guard';
import { RolesGuard } from '../src/common/guards/roles.guard';
import {
  AgeGroup,
  DeliveryZone,
  DeliveryZoneDistrict,
  Notification,
  PasswordResetToken,
  RefreshToken,
  Size,
  StoreSetting,
  User,
} from '../src/database/models';
import { sequelizeCli } from './test-database';
import { createTestApp, getSequelize, truncateTables } from './test-utils';

@Controller('admin/test')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN')
class AdminTestController {
  @Get()
  me(@CurrentUser() user: AuthUser): AuthUser {
    return user;
  }
}

interface AuthBody {
  data: { accessToken: string; user: { id: number; email: string; role: string } };
}

const ORIGIN = 'http://localhost:3000';
const PASSWORD = 'Password123';
const NEW_PASSWORD = 'Different456';
const rahim = {
  fullName: 'Rahim Uddin',
  email: 'rahim@example.com',
  phone: '01712345678',
  password: PASSWORD,
};

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');

jest.setTimeout(30_000); // bcrypt at cost 12 is slow on purpose

describe('Auth', () => {
  let app: NestExpressApplication;
  let ipCount = 0;
  const sendMail = jest.fn<Promise<unknown>, [{ to: string; text: string }]>();

  beforeAll(async () => {
    app = await createTestApp({ controllers: [AdminTestController], sendMail: sendMail as never });
  });

  beforeEach(async () => {
    await truncateTables(getSequelize(app));
    sendMail.mockReset().mockResolvedValue({});
    ipCount += 1; // rate limits are on, so each test is a different visitor
  });

  afterAll(() => app?.close());

  const post = (path: string, body: object = {}, headers: Record<string, string> = {}) =>
    request(app.getHttpServer())
      .post(`/api/v1/auth/${path}`)
      .set({ 'X-Forwarded-For': `10.0.0.${ipCount}`, ...headers })
      .send(body);

  const withCookie = (path: string, token: string, origin = ORIGIN) =>
    post(path, {}, { Origin: origin, Cookie: `velora_rt=${token}` });

  const setCookie = (res: request.Response) =>
    (res.headers['set-cookie'] as unknown as string[] | undefined)?.[0] ?? '';
  const tokenFrom = (res: request.Response) => /velora_rt=([^;]*)/.exec(setCookie(res))?.[1] ?? '';

  const login = (password = PASSWORD, email = rahim.email) => post('login', { email, password });

  /** Registers Rahim and returns the refresh token. */
  const register = async () => tokenFrom(await post('register', rahim).expect(201));

  /** Requests a reset email and returns the token in it. */
  const requestReset = async (email = rahim.email) => {
    const before = sendMail.mock.calls.length;
    await post('forgot-password', { email }).expect(200);
    for (let i = 0; i < 100 && sendMail.mock.calls.length === before; i++) {
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    return /token=([\w-]+)/.exec(sendMail.mock.calls[before]?.[0].text ?? '')?.[1] ?? '';
  };

  const reset = (token: string, password = NEW_PASSWORD) =>
    post('reset-password', { token, password });

  const error = (code: string) => ({ success: false, error: { code } });

  describe('register', () => {
    it('creates a customer and logs them in', async () => {
      const res = await post('register', { ...rahim, email: 'RAHIM@example.com' }).expect(201);
      expect(res.body).toEqual({
        success: true,
        data: {
          accessToken: expect.any(String) as string,
          user: {
            id: 1,
            fullName: 'Rahim Uddin',
            email: 'rahim@example.com',
            phone: '01712345678',
            role: 'CUSTOMER',
          },
        },
      });
      expect(setCookie(res)).toMatch(
        /^velora_rt=[\w-]{86}; Max-Age=604800; Path=\/api\/v1\/auth; Expires=[^;]+; HttpOnly; SameSite=Lax$/,
      );
      const payload = app
        .get(JwtService)
        .decode<{ iat: number; exp: number }>((res.body as AuthBody).data.accessToken);
      expect(payload).toEqual({
        sub: 1,
        role: 'CUSTOMER',
        iat: payload.iat,
        exp: payload.iat + 900,
      });
    });

    it('stores only hashes', async () => {
      const token = await register();
      const user = await User.findByPk(1, { rejectOnEmpty: true });
      expect(user.passwordHash).toMatch(/^\$2[aby]\$12\$/);
      expect(await compare(PASSWORD, user.passwordHash)).toBe(true);
      expect((await RefreshToken.findAll()).map((row) => row.tokenHash)).toEqual([sha256(token)]);
    });

    it('rejects a duplicate email', async () => {
      await register();
      const res = await post('register', rahim).expect(409);
      expect(res.body).toMatchObject(error('EMAIL_TAKEN'));
    });

    it('rejects an attempt to become admin', async () => {
      const res = await post('register', { ...rahim, role: 'ADMIN' }).expect(400);
      expect(res.body).toMatchObject(error('VALIDATION_ERROR'));
      expect(await User.count()).toBe(0);
    });

    it('lists the invalid fields', async () => {
      const res = await post('register', { ...rahim, password: 'short' }).expect(400);
      expect(res.body).toMatchObject({
        error: { code: 'VALIDATION_ERROR', details: [{ field: 'password' }] },
      });
    });
  });

  describe('login', () => {
    it('logs in with any email case and records the time', async () => {
      await register();
      const res = await login(PASSWORD, 'Rahim@Example.com').expect(200);
      expect((res.body as AuthBody).data.user.email).toBe(rahim.email);
      expect(tokenFrom(res)).toHaveLength(86);
      expect((await User.findByPk(1))?.lastLoginAt).toBeInstanceOf(Date);
    });

    it('gives one answer for a wrong password, unknown email and inactive account', async () => {
      await register();
      const wrong = await login('Wrong12345').expect(401);
      const unknown = await login(PASSWORD, 'nobody@example.com').expect(401);
      await User.update({ isActive: false }, { where: { id: 1 } });
      const inactive = await login().expect(401);
      for (const res of [wrong, unknown, inactive]) {
        expect(res.body).toMatchObject({
          error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' },
        });
        expect(setCookie(res)).toBe('');
      }
    });

    it('is rate limited per visitor', async () => {
      for (let i = 0; i < 5; i++) await login('Wrong12345').expect(401);
      const res = await login().expect(429);
      expect(res.body).toMatchObject(error('RATE_LIMITED'));
      ipCount += 1;
      await login('Wrong12345').expect(401);
    });
  });

  describe('refresh', () => {
    it('rotates the token', async () => {
      const first = await register();
      const res = await withCookie('refresh', first).expect(200);
      const second = tokenFrom(res);
      expect((res.body as AuthBody).data.accessToken).toEqual(expect.any(String));
      expect(second).not.toBe(first);
      await withCookie('refresh', second).expect(200);
    });

    it('revokes every session when a used token comes back', async () => {
      const first = await register();
      const other = tokenFrom(await login());
      const second = tokenFrom(await withCookie('refresh', first).expect(200));
      const res = await withCookie('refresh', first).expect(401);
      expect(res.body).toMatchObject(error('INVALID_REFRESH_TOKEN'));
      expect(await RefreshToken.count({ where: { revokedAt: null } })).toBe(0);
      await withCookie('refresh', second).expect(401);
      await withCookie('refresh', other).expect(401);
    });

    it('lets only one of two simultaneous requests through', async () => {
      const token = await register();
      const both = await Promise.all([withCookie('refresh', token), withCookie('refresh', token)]);
      expect(both.map((res) => res.status).sort()).toEqual([200, 401]);
    });

    it('leaves other users alone when a token is reused', async () => {
      const first = await register();
      const karim = await post('register', { ...rahim, email: 'karim@example.com' }).expect(201);
      await withCookie('refresh', first).expect(200);
      await withCookie('refresh', first).expect(401);
      await withCookie('refresh', tokenFrom(karim)).expect(200);
    });

    it('rejects missing, unknown and expired tokens', async () => {
      const token = await register();
      await post('refresh', {}, { Origin: ORIGIN }).expect(401);
      await withCookie('refresh', 'unknown').expect(401);
      await RefreshToken.update({ expiresAt: new Date(Date.now() - 5000) }, { where: {} });
      await withCookie('refresh', token).expect(401);
    });

    it('rejects a deactivated user', async () => {
      const token = await register();
      await User.update({ isActive: false }, { where: { id: 1 } });
      await withCookie('refresh', token).expect(401);
    });

    it.each(['refresh', 'logout'])('%s rejects another origin', async (path) => {
      const token = await register();
      await withCookie(path, token, 'https://evil.example').expect(403);
      await post(path, {}, { Cookie: `velora_rt=${token}` }).expect(403);
      await withCookie('refresh', token).expect(200);
    });
  });

  describe('logout', () => {
    it('revokes the token and clears the cookie', async () => {
      const token = await register();
      const res = await withCookie('logout', token).expect(200);
      expect(setCookie(res)).toMatch(
        /^velora_rt=; .*Path=\/api\/v1\/auth; Expires=Thu, 01 Jan 1970/,
      );
      await withCookie('refresh', token).expect(401);
    });

    it('succeeds without a session', () => post('logout', {}, { Origin: ORIGIN }).expect(200));
  });

  describe('password reset', () => {
    it('emails a link that changes the password once and ends every session', async () => {
      const session = await register();
      const token = await requestReset();
      expect(sendMail.mock.calls[0]?.[0].to).toBe(rahim.email);
      expect((await PasswordResetToken.findOne())?.tokenHash).toBe(sha256(token));

      await reset(token).expect(200);
      await login().expect(401);
      await login(NEW_PASSWORD).expect(200);
      await withCookie('refresh', session).expect(401);

      const again = await reset(token, 'Another789').expect(400);
      expect(again.body).toMatchObject(error('INVALID_RESET_TOKEN'));
    });

    it('answers the same for an unknown or inactive account, and sends nothing', async () => {
      await register();
      const known = await post('forgot-password', { email: rahim.email }).expect(200);
      const unknown = await post('forgot-password', { email: 'nobody@example.com' }).expect(200);
      expect(unknown.body).toEqual(known.body);
      await User.update({ isActive: false }, { where: { id: 1 } });
      await post('forgot-password', { email: rahim.email }).expect(200);
      await new Promise((resolve) => setTimeout(resolve, 300));
      expect(sendMail).toHaveBeenCalledTimes(1);
    });

    it('answers the same when the email cannot be sent', async () => {
      await register();
      sendMail.mockRejectedValue(new Error('SMTP down'));
      expect(await requestReset()).not.toBe('');
    });

    it.each([
      ['SENT', null],
      ['FAILED', 'SMTP down'],
    ])('records the email as %s', async (status, errorMessage) => {
      await register();
      if (errorMessage) sendMail.mockRejectedValue(new Error(errorMessage));
      await requestReset();
      for (let wait = 0; wait < 100 && (await Notification.count()) === 0; wait += 1) {
        await new Promise((resolve) => setTimeout(resolve, 20));
      }
      expect(await Notification.findAll()).toMatchObject([
        {
          orderId: null,
          recipientEmail: rahim.email,
          templateType: 'PASSWORD_RESET',
          status,
          errorMessage,
        },
      ]);
    });

    it('expires after 30 minutes', async () => {
      await register();
      const token = await requestReset();
      const { expiresAt } = await PasswordResetToken.findByPk(1, { rejectOnEmpty: true });
      expect(Math.abs(expiresAt.getTime() - Date.now() - 30 * 60_000)).toBeLessThan(10_000);
      await PasswordResetToken.update({ expiresAt: new Date(Date.now() - 5000) }, { where: {} });
      await reset(token).expect(400);
      await login().expect(200);
    });

    it('a newer link replaces the older one', async () => {
      await register();
      const older = await requestReset();
      const newer = await requestReset();
      await reset(older).expect(400);
      await reset(newer).expect(200);
    });

    it('works once when used twice at the same time', async () => {
      await register();
      const token = await requestReset();
      const both = await Promise.all([reset(token), reset(token, 'Another789')]);
      expect(both.map((res) => res.status).sort()).toEqual([200, 400]);
    });

    it('does not use up the link on a weak password', async () => {
      await register();
      const token = await requestReset();
      await reset(token, 'weak').expect(400);
      await reset(token).expect(200);
    });

    it('requires 14 characters from an admin', async () => {
      await register();
      await User.update({ role: 'ADMIN' }, { where: { id: 1 } });
      const token = await requestReset();
      const res = await reset(token, 'Short12345678').expect(400);
      expect(res.body).toMatchObject(error('WEAK_PASSWORD'));
      await reset(token, 'LongEnough1234').expect(200);
    });
  });

  describe('admin routes', () => {
    const get = (token?: string) =>
      request(app.getHttpServer())
        .get('/api/v1/admin/test')
        .set(token ? { Authorization: `Bearer ${token}` } : {});

    it('reject guests and customers, accept the seeded admin', async () => {
      process.env.ADMIN_EMAIL = 'Owner@example.com';
      process.env.ADMIN_NAME = 'Store Owner';
      const seed = () => sequelizeCli('db:seed', '--seed', '202612110001-initial-bootstrap.js');

      process.env.ADMIN_PASSWORD = 'TooShort12345';
      expect(seed).toThrow();
      process.env.ADMIN_PASSWORD = 'a-long-passphrase-1';
      seed();
      await AgeGroup.destroy({ where: { slug: 'teens' } });
      expect(await DeliveryZone.count()).toBe(3);
      expect(await DeliveryZoneDistrict.count()).toBe(8);
      await DeliveryZone.destroy({ where: { chargeBdt: 100 } });
      seed(); // safe to rerun, and keeps the admin's edits
      expect(await User.count()).toBe(1);
      expect(await AgeGroup.count()).toBe(3);
      expect(await DeliveryZone.count()).toBe(2);
      expect(await Size.count()).toBe(16);
      expect(await StoreSetting.findAll()).toMatchObject([
        { id: 1, storeName: 'VELORA', maxCodAmount: 25000, freeDeliveryThreshold: 3000 },
      ]);

      const customer = (await post('register', rahim).expect(201)).body as AuthBody;
      const admin = (await login('a-long-passphrase-1', 'owner@example.com').expect(200))
        .body as AuthBody;

      expect((await get().expect(401)).body).toMatchObject(error('UNAUTHORIZED'));
      expect((await get(customer.data.accessToken).expect(403)).body).toMatchObject(
        error('FORBIDDEN'),
      );
      const res = await get(admin.data.accessToken).expect(200);
      expect(res.body).toEqual({
        success: true,
        data: { id: admin.data.user.id, role: 'ADMIN' },
      });
    });
  });

  it('allows credentialed CORS from the storefront only', async () => {
    const preflight = (origin: string) =>
      request(app.getHttpServer())
        .options('/api/v1/auth/login')
        .set({ Origin: origin, 'Access-Control-Request-Method': 'POST' });
    expect((await preflight(ORIGIN)).headers).toMatchObject({
      'access-control-allow-origin': ORIGIN,
      'access-control-allow-credentials': 'true',
    });
    const evil = await preflight('https://evil.example');
    expect(evil.headers['access-control-allow-origin']).not.toBe('https://evil.example');
  });

  it('wraps unknown routes and malformed JSON in the error envelope', async () => {
    const missing = await request(app.getHttpServer()).get('/api/v1/nope').expect(404);
    expect(missing.body).toMatchObject(error('NOT_FOUND'));
    const malformed = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .set('Content-Type', 'application/json')
      .send('{bad')
      .expect(400);
    expect(malformed.body).toMatchObject(error('BAD_REQUEST'));
  });
});

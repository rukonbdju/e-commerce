import type { NestExpressApplication } from '@nestjs/platform-express';
import { hash } from 'bcryptjs';
import request from 'supertest';
import { Address, PasswordResetToken, RefreshToken, User } from '../src/database/models';
import { createClient, type Body, type Client } from './catalog-fixtures';
import { createTestApp, getSequelize, truncateTables } from './test-utils';

interface SavedAddress {
  id: number;
  label: string | null;
  isDefault: boolean;
}

const TEXT = expect.any(String) as string;

const home = {
  label: 'Home',
  recipientName: 'Farhana Rahman',
  phone: '+8801712345678',
  division: 'Dhaka',
  district: 'Dhaka',
  area: 'Dhanmondi',
  streetAddress: 'House 14',
  postalCode: '1209',
};

describe('Customer account', () => {
  let app: NestExpressApplication;
  let customer: Client;

  beforeAll(async () => {
    app = await createTestApp();
  });

  beforeEach(async () => {
    await truncateTables(getSequelize(app));
    customer = await createClient(app, 'CUSTOMER');
  });

  afterAll(() => app?.close());

  it('is only for customers', async () => {
    const admin = await createClient(app);
    for (const path of ['/account/profile', '/account/addresses']) {
      expect((await admin.send('get', path)).status).toBe(403);
      await request(app.getHttpServer()).get(`/api/v1${path}`).expect(401);
    }
    expect((await admin.send('patch', '/account/password', {})).status).toBe(403);
  });

  describe('profile', () => {
    it('shows and changes the name and phone', async () => {
      const before = await customer.send('get', '/account/profile');
      expect(before.body.data).toEqual({
        id: customer.userId,
        fullName: 'Store Owner',
        email: TEXT,
        phone: null,
        role: 'CUSTOMER',
      });
      const { status, body } = await customer.send('patch', '/account/profile', {
        fullName: ' Farhana ',
        phone: '+88 01712-345678',
      });
      expect(status).toBe(200);
      expect(body.data).toEqual({
        ...before.body.data,
        fullName: 'Farhana',
        phone: '01712345678',
      });
    });

    it('rejects other fields and bad values', async () => {
      for (const body of [
        { email: 'a@b.co' },
        { role: 'ADMIN' },
        { fullName: '' },
        { phone: '1' },
      ]) {
        expect((await customer.send('patch', '/account/profile', body)).status).toBe(400);
      }
    });
  });

  describe('password', () => {
    const change = (body: object) =>
      request(app.getHttpServer())
        .patch('/api/v1/account/password')
        .set('Authorization', `Bearer ${customer.token}`)
        .set('X-Forwarded-For', `10.8.0.${customer.userId}`)
        .send(body);
    const tokenRow = (tokenHash: string) => ({
      userId: customer.userId,
      tokenHash: tokenHash.repeat(64),
      expiresAt: new Date(Date.now() + 60_000),
    });

    beforeEach(() => User.update({ passwordHash: hashOfOld }, { where: { id: customer.userId } }));
    let hashOfOld: string;
    beforeAll(async () => {
      hashOfOld = await hash('old-pass-1', 4);
    });

    it('replaces every session with a new one, and cancels reset links', async () => {
      await RefreshToken.create(tokenRow('a'));
      const reset = await PasswordResetToken.create(tokenRow('b'));
      const response = await change({ currentPassword: 'old-pass-1', password: 'new-pass-2' });
      expect(response.status).toBe(200);
      const { data } = response.body as Body<{ user: { email: string } }>;
      expect(data).toEqual({
        accessToken: TEXT,
        user: expect.objectContaining({ id: customer.userId, role: 'CUSTOMER' }) as object,
      });
      expect(response.headers['set-cookie']![0]).toMatch(
        /^velora_rt=.+Path=\/api\/v1\/auth;.*HttpOnly/,
      );
      expect(await RefreshToken.count({ where: { revokedAt: null } })).toBe(1);
      expect((await reset.reload()).usedAt).not.toBeNull();

      const login = (password: string) =>
        request(app.getHttpServer())
          .post('/api/v1/auth/login')
          .send({ email: data.user.email, password });
      await login('old-pass-1').expect(401);
      await login('new-pass-2').expect(200);
    });

    it('needs the current password and a strong new one', async () => {
      await RefreshToken.create(tokenRow('a'));
      const wrong = await change({ currentPassword: 'guess-1234', password: 'new-pass-2' });
      // Not 401, which would make the web app think that the session ended.
      expect(wrong).toMatchObject({
        status: 400,
        body: { error: { code: 'WRONG_PASSWORD', details: [{ field: 'currentPassword' }] } },
      });
      const weak = await change({ currentPassword: 'old-pass-1', password: 'short' });
      expect(weak).toMatchObject({ status: 400, body: { error: { code: 'VALIDATION_ERROR' } } });
      expect(await RefreshToken.count({ where: { revokedAt: null } })).toBe(1);
    });
  });

  describe('addresses', () => {
    const list = async () =>
      (await customer.send<SavedAddress[]>('get', '/account/addresses')).body.data;
    const add = async (values: object = {}) => {
      const result = await customer.send<SavedAddress>('post', '/account/addresses', {
        ...home,
        ...values,
      });
      expect(result.status).toBe(201);
      return result.body.data;
    };

    it('saves the first one as the default', async () => {
      const address = await add({ isDefault: false });
      expect(address).toEqual({
        ...home,
        id: expect.any(Number) as number,
        phone: '01712345678',
        isDefault: true,
      });
      expect(await list()).toEqual([address]);
    });

    it('keeps exactly one default, and lists it first', async () => {
      const first = await add();
      const second = await add({ label: 'Office' });
      expect(second.isDefault).toBe(false);
      const third = await add({ label: 'Parents', isDefault: true });
      expect((await list()).map(({ id, isDefault }) => [id, isDefault])).toEqual([
        [third.id, true],
        [first.id, false],
        [second.id, false],
      ]);
      const path = `/account/addresses/${second.id}`;
      await customer.send('patch', path, { isDefault: true });
      expect((await list())[0]).toMatchObject({ id: second.id, isDefault: true });
      // There is always a default, so it can only move to another address.
      const kept = await customer.send('patch', path, { isDefault: false });
      expect(kept.body.data).toMatchObject({ isDefault: true });
      expect(await Address.count({ where: { isDefault: true } })).toBe(1);
    });

    it('keeps one default when several are added at once', async () => {
      await Promise.all([1, 2, 3].map(() => add({ isDefault: true })));
      expect(await Address.count({ where: { isDefault: true } })).toBe(1);
    });

    it('changes only the given fields, and clears optional ones', async () => {
      const { id } = await add();
      const { status, body } = await customer.send('patch', `/account/addresses/${id}`, {
        area: 'Savar',
        label: null,
        postalCode: null,
      });
      expect(status).toBe(200);
      expect(body.data).toMatchObject({
        area: 'Savar',
        label: null,
        postalCode: null,
        streetAddress: 'House 14',
        isDefault: true,
      });
    });

    it('rejects a district outside its division', async () => {
      const wrong = { status: 400, body: { error: { code: 'INVALID_DISTRICT' } } };
      const body = { ...home, district: 'Sylhet' };
      expect(await customer.send('post', '/account/addresses', body)).toMatchObject(wrong);
      const { id } = await add();
      const path = `/account/addresses/${id}`;
      expect(await customer.send('patch', path, { division: 'Sylhet' })).toMatchObject(wrong);
    });

    it('makes another address the default when the default is deleted', async () => {
      const first = await add();
      const second = await add();
      expect((await customer.send('delete', `/account/addresses/${first.id}`)).status).toBe(200);
      expect(await list()).toMatchObject([{ id: second.id, isDefault: true }]);
      await customer.send('delete', `/account/addresses/${second.id}`);
      expect(await list()).toEqual([]);
    });

    it("hides other people's addresses", async () => {
      const { id } = await add();
      const other = await createClient(app, 'CUSTOMER');
      const missing = { status: 404, body: { error: { code: 'ADDRESS_NOT_FOUND' } } };
      const path = `/account/addresses/${id}`;
      expect((await other.send('get', '/account/addresses')).body.data).toEqual([]);
      expect(await other.send('patch', path, { area: 'Savar' })).toMatchObject(missing);
      expect(await other.send('delete', path)).toMatchObject(missing);
      expect(await list()).toMatchObject([{ id, area: 'Dhanmondi' }]);
    });
  });
});

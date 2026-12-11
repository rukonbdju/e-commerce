import type { INestApplication } from '@nestjs/common';
import { QueryTypes, UniqueConstraintError } from 'sequelize';
import type { Sequelize } from 'sequelize-typescript';
import { Address, PasswordResetToken, RefreshToken, User } from '../src/database/models';
import { assertTestDatabase, sequelizeCli } from './test-database';
import { createTestApp, getSequelize, listTables, truncateTables } from './test-utils';

const CORE_TABLES = [
  'addresses',
  'blacklisted_phones',
  'password_reset_tokens',
  'refresh_tokens',
  'users',
];

describe('Database', () => {
  let app: INestApplication;
  let sequelize: Sequelize;

  beforeAll(async () => {
    app = await createTestApp();
    sequelize = getSequelize(app);
  });

  beforeEach(() => truncateTables(sequelize));

  afterAll(() => app?.close());

  const createUser = (email = 'rahim@example.com') =>
    User.create({ fullName: 'Rahim Uddin', email, passwordHash: 'hash' });

  const expiresAt = new Date('2026-01-15T18:30:00Z');

  describe('test database guard', () => {
    it.each(['velora_dev', 'velora_db', '', undefined])('rejects %p', (name) => {
      expect(() => assertTestDatabase(name)).toThrow(/must end in _test/);
    });

    it('connects to a test database', () => {
      expect(sequelize.getDatabaseName()).toMatch(/_test$/);
    });
  });

  describe('migrations', () => {
    afterAll(() => sequelizeCli('db:migrate'));

    it('can be undone and applied again', async () => {
      expect(await listTables(sequelize)).toEqual(expect.arrayContaining(CORE_TABLES));
      sequelizeCli('db:migrate:undo:all');
      expect(await listTables(sequelize)).toEqual([]);
      sequelizeCli('db:migrate');
      expect(await listTables(sequelize)).toEqual(expect.arrayContaining(CORE_TABLES));
    }, 60_000);

    it('create InnoDB utf8mb4_unicode_ci tables', async () => {
      const rows = await sequelize.query<{ engine: string; collation: string }>(
        `SELECT DISTINCT ENGINE AS engine, TABLE_COLLATION AS collation
         FROM information_schema.TABLES
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME <> 'SequelizeMeta'`,
        { type: QueryTypes.SELECT },
      );
      expect(rows).toEqual([{ engine: 'InnoDB', collation: 'utf8mb4_unicode_ci' }]);
    });
  });

  describe('models', () => {
    it('apply defaults and read back what was written', async () => {
      const { id } = await createUser();
      expect((await User.findByPk(id, { rejectOnEmpty: true })).toJSON()).toMatchObject({
        id,
        fullName: 'Rahim Uddin',
        phone: null,
        role: 'CUSTOMER',
        isActive: true,
        lastLoginAt: null,
      });
    });

    it('reject a duplicate email, ignoring case', async () => {
      await createUser();
      await expect(createUser('RAHIM@example.com')).rejects.toThrow(UniqueConstraintError);
    });

    it('delete tokens and addresses along with their user', async () => {
      const user = await createUser();
      await RefreshToken.create({ userId: user.id, tokenHash: 'a'.repeat(64), expiresAt });
      await PasswordResetToken.create({ userId: user.id, tokenHash: 'b'.repeat(64), expiresAt });
      await Address.create({
        userId: user.id,
        recipientName: 'Rahim Uddin',
        phone: '01712345678',
        division: 'Dhaka',
        district: 'Dhaka',
        area: 'Dhanmondi',
        streetAddress: 'House 1, Road 7',
      });
      await user.destroy();
      expect(await RefreshToken.count()).toBe(0);
      expect(await PasswordResetToken.count()).toBe(0);
      expect(await Address.count()).toBe(0);
    });

    it('store dates in UTC', async () => {
      const user = await createUser();
      const token = await RefreshToken.create({
        userId: user.id,
        tokenHash: 'a'.repeat(64),
        expiresAt,
      });
      const [row] = await sequelize.query<{ stored: string }>(
        'SELECT CAST(expires_at AS CHAR) AS stored FROM refresh_tokens',
        { type: QueryTypes.SELECT },
      );
      expect(row?.stored).toBe('2026-01-15 18:30:00');
      expect((await token.reload()).expiresAt).toEqual(expiresAt);
    });
  });
});

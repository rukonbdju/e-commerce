import type { INestApplication, Type } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { getConnectionToken } from '@nestjs/sequelize';
import { Test } from '@nestjs/testing';
import { QueryTypes } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { MAIL_TRANSPORT, type MailTransport } from '../src/modules/mail/mail.service';
import { FILE_STORE, type FileStore } from '../src/modules/media/media.service';
import { TAG_SENDER, type TagSender } from '../src/modules/revalidation/revalidation.service';
import { assertTestDatabase } from './test-database';

interface TestAppOptions {
  /** Extra test-only routes. */
  controllers?: Type[];
  sendMail?: MailTransport['sendMail'];
  fileStore?: FileStore;
  sendTags?: TagSender;
}

const offline = () => Promise.reject(new Error('Pass a fileStore to this test app'));

/** The real app, except that no email, file or request leaves it. */
export async function createTestApp({
  controllers = [],
  sendMail = () => Promise.resolve(),
  fileStore = { upload: offline, delete: offline },
  sendTags = () => Promise.resolve(),
}: TestAppOptions = {}): Promise<NestExpressApplication> {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule], controllers })
    .overrideProvider(MAIL_TRANSPORT)
    .useValue({ sendMail } satisfies MailTransport)
    .overrideProvider(FILE_STORE)
    .useValue(fileStore)
    .overrideProvider(TAG_SENDER)
    .useValue(sendTags)
    .compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>();
  configureApp(app);
  await app.init();
  return app;
}

export function getSequelize(app: INestApplication): Sequelize {
  return app.get<Sequelize>(getConnectionToken());
}

export async function listTables(sequelize: Sequelize): Promise<string[]> {
  const rows = await sequelize.query<{ name: string }>(
    `SELECT TABLE_NAME AS name FROM information_schema.TABLES
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME <> 'SequelizeMeta' ORDER BY TABLE_NAME`,
    { type: QueryTypes.SELECT },
  );
  return rows.map((row) => row.name);
}

/** Empties every table except the migration history. */
export async function truncateTables(sequelize: Sequelize): Promise<void> {
  assertTestDatabase(sequelize.getDatabaseName());
  const tables = await listTables(sequelize);
  // The transaction pins one connection: FOREIGN_KEY_CHECKS is per connection.
  await sequelize.transaction(async (transaction) => {
    await sequelize.query('SET FOREIGN_KEY_CHECKS = 0', { transaction });
    try {
      for (const table of tables) {
        await sequelize.query(`TRUNCATE TABLE \`${table}\``, { transaction });
      }
    } finally {
      await sequelize.query('SET FOREIGN_KEY_CHECKS = 1', { transaction });
    }
  });
}

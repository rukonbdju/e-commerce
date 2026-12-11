import type { INestApplication } from '@nestjs/common';
import { getConnectionToken } from '@nestjs/sequelize';
import { Test } from '@nestjs/testing';
import { QueryTypes } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { assertTestDatabase } from './test-database';

export async function createTestApp(): Promise<INestApplication<App>> {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication<INestApplication<App>>();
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

import { execFileSync } from 'node:child_process';
import path from 'node:path';

/** Tests wipe data, so they may only ever touch a database named *_test. */
export function assertTestDatabase(name: string | undefined): string {
  if (!name?.endsWith('_test')) {
    throw new Error(`Refusing to run tests on database "${name}": its name must end in _test`);
  }
  return name;
}

/** Overrides DB_NAME from .env. Call before loading the app or sequelize-cli. */
export function useTestDatabase(): void {
  process.env.DB_NAME = assertTestDatabase(process.env.DB_TEST_NAME ?? 'velora_test');
}

export function sequelizeCli(...args: string[]): string {
  assertTestDatabase(process.env.DB_NAME);
  return execFileSync(
    process.execPath,
    [require.resolve('sequelize-cli/lib/sequelize'), ...args, '--env', 'test'],
    { cwd: path.resolve(__dirname, '..'), encoding: 'utf8', env: process.env },
  );
}

import { sequelizeCli, useTestDatabase } from './test-database';

export default function globalSetup(): void {
  useTestDatabase();
  sequelizeCli('db:migrate');
}

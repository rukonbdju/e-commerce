// Starts the built API on an empty, freshly seeded test database, for the browser tests
// (velora-web/e2e) and the load test (load/). Run `npm run build` first.
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const WEB_URL = process.env.E2E_WEB_URL ?? 'http://localhost:3100';

// These win over .env. Nothing may leave this machine: no email, no file.
Object.assign(process.env, {
  NODE_ENV: 'production',
  PORT: process.env.PORT ?? '3101',
  FRONTEND_URL: WEB_URL,
  COOKIE_DOMAIN: 'localhost',
  DB_NAME: process.env.DB_TEST_NAME ?? 'velora_test',
  JWT_ACCESS_SECRET: 'e2e-only-secret-'.repeat(4),
  JWT_ACCESS_EXPIRES_IN: '15m',
  ADMIN_EMAIL: 'admin@example.com',
  ADMIN_PASSWORD: 'e2e-admin-password-1',
  ADMIN_NAME: 'Test Admin',
  ADMIN_ALERT_EMAIL: 'owner@example.com',
  MAIL_FROM: 'VELORA <no-reply@example.com>',
  SMTP_HOST: '127.0.0.1',
  SMTP_PORT: '1',
  SMTP_USER: '',
  IMAGEKIT_PRIVATE_KEY: '',
  NEXT_REVALIDATE_URL: `${WEB_URL}/api/revalidate`,
  NEXT_REVALIDATE_SECRET: 'e2e-only-web-secret',
});

if (!process.env.DB_NAME.endsWith('_test')) {
  throw new Error(`Refusing to wipe "${process.env.DB_NAME}": its name must end in _test`);
}

const root = path.resolve(__dirname, '..');
const sequelize = (...args) =>
  execFileSync(
    process.execPath,
    [require.resolve('sequelize-cli/lib/sequelize'), ...args, '--env', 'test'],
    { cwd: root, stdio: 'inherit' },
  );
sequelize('db:migrate:undo:all');
sequelize('db:migrate');
sequelize('db:seed', '--seed', '202612110001-initial-bootstrap.js');

require('../dist/main.js');

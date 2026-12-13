import { useTestDatabase } from './test-database';

useTestDatabase();
// Set before the app loads, so these win over .env and CI needs no secrets.
process.env.JWT_ACCESS_SECRET = 'test-only-secret-'.repeat(4);
process.env.JWT_ACCESS_EXPIRES_IN = '15m';
process.env.FRONTEND_URL = 'http://localhost:3000';
process.env.COOKIE_DOMAIN = 'localhost';
process.env.ADMIN_ALERT_EMAIL = 'owner@example.com';
process.env.NEXT_REVALIDATE_SECRET = 'test-only-web-secret';
process.env.MAIL_FROM = 'VELORA <no-reply@example.com>';

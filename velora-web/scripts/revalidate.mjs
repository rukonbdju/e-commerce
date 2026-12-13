// Run after each deploy, once both apps are up: `next build` works without the API, so the
// first pages can be empty until this clears them.
import nextEnv from '@next/env';

nextEnv.loadEnvConfig(process.cwd());
const { NEXT_PUBLIC_SITE_URL: site = 'http://localhost:3000', REVALIDATE_SECRET: secret = '' } =
  process.env;

const response = await fetch(new URL('/api/revalidate', site), {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', 'X-Revalidate-Secret': secret },
  body: JSON.stringify({ tags: ['settings', 'categories', 'products', 'home'] }),
});
if (!response.ok) throw new Error(`${site} answered ${response.status}`);
console.log(`Cleared the cached pages of ${site}`);

#!/usr/bin/env node
// Checks a deployed shop from the outside. It changes nothing, so it is safe on the live site.
// Usage: node scripts/smoke.mjs https://<domain> https://api.<domain>
import net from 'node:net';
import { pathToFileURL } from 'node:url';

const SECURITY_HEADERS = ['strict-transport-security', 'x-content-type-options', 'x-frame-options'];
const SEEDED_CONTACTS = ['01700000000', 'support@velorashop.com'];
const PRIVATE_PATHS = ['/admin', '/account', '/cart', '/checkout'];

const need = (condition, problem) => { if (!condition) throw new Error(problem); };
const needStatus = ({ status }, expected) => need(status === expected, `answered ${status}, expected ${expected}`);

function isPortOpen(host, port) {
  return new Promise((resolve) => {
    const socket = net.connect({ host, port, timeout: 5_000 });
    const finish = (open) => () => { socket.destroy(); resolve(open); };
    socket.on('connect', finish(true)).on('timeout', finish(false)).on('error', finish(false));
  });
}

/** Runs every check, even after a failure. A failed one has a `problem`. */
export async function smoke(siteUrl, apiUrl, { fetch = globalThis.fetch, portOpen = isPortOpen } = {}) {
  const site = new URL(siteUrl).origin, api = new URL(apiUrl).origin;
  const get = (url, options) => fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(15_000), ...options });
  const ok = async (url) => { const response = await get(url); needStatus(response, 200); return response; };
  const html = async (path) => (await ok(site + path)).text();
  const apiJson = async (path) => (await ok(`${api}/api/v1${path}`)).json();
  const firstProduct = async () => {
    const [product] = (await apiJson('/products')).data;
    need(product, 'the shop has no products');
    return product;
  };

  const checks = {
    'API and database': async () =>
      need((await apiJson('/health')).database === 'connected', 'the database is not connected'),
    'API accepts the site': async () => {
      const { headers } = await get(`${api}/api/v1/health`, { headers: { Origin: site } });
      const allowed = headers.get('access-control-allow-origin');
      need(allowed === site, `it allows ${allowed}; check FRONTEND_URL`);
    },
    'Admin API needs a login': async () => needStatus(await get(`${api}/api/v1/admin/orders`), 401),
    'Store contact details': async () => {
      const { supportEmail, supportPhone, storeAddress } = (await apiJson('/settings/public')).data;
      need(supportEmail && supportPhone && storeAddress, 'set the email, phone and address in /admin/settings');
      const seeded = SEEDED_CONTACTS.filter((value) => [supportEmail, supportPhone].includes(value));
      need(seeded.length === 0, `replace the example ${seeded.join(' and ')} in /admin/settings`);
    },
    'Home page': async () => {
      const page = await html('/');
      need(page.includes('<h1'), 'no heading in its HTML');
      // The build fixes the NEXT_PUBLIC_* values, so a wrong one needs a new build.
      const canonical = page.match(/<link rel="canonical" href="([^"]*)"/)?.[1];
      need(canonical && new URL(canonical).origin === site, `its canonical address is ${canonical}; fix NEXT_PUBLIC_SITE_URL and build again`);
    },
    'Security headers': async () => {
      const { headers: siteHeaders } = await get(`${site}/`);
      const { headers: apiHeaders } = await get(`${api}/api/v1/health`);
      for (const [name, headers] of [['site', siteHeaders], ['API', apiHeaders]]) {
        const missing = SECURITY_HEADERS.filter((header) => !headers.has(header));
        need(missing.length === 0, `the ${name} lacks ${missing.join(', ')}`);
      }
      need((siteHeaders.get('content-security-policy') ?? '').includes(api), 'the site may not call the API; fix NEXT_PUBLIC_API_URL and build again');
    },
    'Product page': async () =>
      need((await html(`/products/${(await firstProduct()).slug}`)).includes('<h1'), 'no heading in its HTML'),
    'Product photo': async () => {
      const { slug, image } = await firstProduct();
      need(image, `${slug} has no photo`);
      await ok(image.url);
    },
    '20 or more products': async () => {
      const { total } = (await apiJson('/products')).meta;
      need(total >= 20, `only ${total}`);
    },
    'robots.txt': async () => {
      const robots = await html('/robots.txt');
      const missing = PRIVATE_PATHS.filter((path) => !robots.includes(`Disallow: ${path}`));
      need(missing.length === 0, `does not disallow ${missing.join(', ')}`);
      need(robots.includes(`Sitemap: ${site}/sitemap.xml`), 'names the wrong sitemap');
    },
    Sitemap: async () => {
      const { slug } = await firstProduct();
      need((await html('/sitemap.xml')).includes(`${site}/products/${slug}<`), `lacks ${slug}; run \`revalidate\` in velora-web`);
    },
    'Cache clearing needs the secret': async () =>
      needStatus(await get(`${site}/api/revalidate`, { method: 'POST', body: '{"tags":[]}' }), 401),
    'HTTP redirects to HTTPS': async () => {
      for (const origin of [site, api]) {
        const { status, headers } = await get(`${origin.replace('https:', 'http:')}/`);
        const isMoved = [301, 308].includes(status) && headers.get('location')?.startsWith('https://');
        need(isMoved, `${origin} does not redirect permanently`);
      }
    },
    'Source files are private': async () => {
      for (const url of [site, api].flatMap((origin) => [`${origin}/package.json`, `${origin}/.env`])) {
        need((await get(url)).status !== 200, `${url} is public; fix the document root in Plesk`);
      }
    },
    'Database port is closed': async () =>
      need(!(await portOpen(new URL(api).hostname, 3306)), '3306 is open to the internet'),
  };

  const results = [];
  for (const [name, check] of Object.entries(checks)) {
    const problem = await check().then(() => undefined, (error) => error.cause?.message || error.message);
    results.push({ name, problem });
  }
  return results;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [site, api] = process.argv.slice(2);
  if (!site || !api) {
    console.error('Usage: node scripts/smoke.mjs https://<domain> https://api.<domain>');
    process.exit(2);
  }
  const results = await smoke(site, api);
  for (const { name, problem } of results) console.log(problem ? `FAIL ${name}: ${problem}` : `ok   ${name}`);
  process.exitCode = results.some(({ problem }) => problem) ? 1 : 0;
}

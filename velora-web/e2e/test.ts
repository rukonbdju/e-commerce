import { expect, test as base, type Page } from '@playwright/test';
import { adminApi, randomIp, type AdminApi } from './admin-api';
import { ADMIN } from './environment';

interface Fixtures {
  admin: AdminApi;
  /** A second browser, logged in to the admin area. */
  adminPage: Page;
}

/** Collects what must never happen on any page. */
function watch(page: Page): string[] {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(`Uncaught: ${error.message}`));
  page.on('console', (message) => {
    if (/Content Security Policy|hydrat/i.test(message.text())) problems.push(message.text());
  });
  return problems;
}

export const test = base.extend<Fixtures>({
  extraHTTPHeaders: async ({}, provide) => provide({ 'X-Forwarded-For': randomIp() }),

  page: async ({ page }, provide) => {
    const problems = watch(page);
    await provide(page);
    expect(problems).toEqual([]);
  },

  admin: async ({ request }, provide) => provide(await adminApi(request)),

  adminPage: async ({ browser, baseURL }, provide) => {
    const context = await browser.newContext({
      baseURL,
      viewport: { width: 1280, height: 800 },
      extraHTTPHeaders: { 'X-Forwarded-For': randomIp() },
    });
    const page = await context.newPage();
    const problems = watch(page);
    page.on('dialog', (dialog) => void dialog.accept());
    await page.goto('/admin/login');
    await page.getByLabel('Email').fill(ADMIN.email);
    await page.getByLabel('Password').fill(ADMIN.password);
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
    await provide(page);
    await context.close();
    expect(problems).toEqual([]);
  },
});

export { expect };

const digits = (count: number) =>
  Array.from({ length: count }, () => Math.floor(Math.random() * 10)).join('');

/** Two orders for one phone and amount within two minutes are refused, so use a new phone. */
export const randomPhone = () => `017${digits(8)}`;
export const unique = (name: string) => `${name} ${digits(6)}`;

/** Adds the product on its page and returns the bag that opens. */
export async function addToBag(page: Page, slug: string) {
  await page.goto(`/products/${slug}`);
  await page.getByRole('button', { name: 'Black' }).click();
  await page.getByRole('button', { name: 'Select size EU 40' }).click();
  await page.getByRole('button', { name: /^Add to Bag/ }).click();
  const bag = page.getByRole('dialog');
  await expect(bag.getByRole('list', { name: 'Items in your bag' })).toBeVisible();
  return bag;
}

/** Fills in the checkout form for one ৳1,200 product, orders it and returns the order number. */
export async function checkOut(page: Page, phone: string) {
  await page.getByLabel('Full name *').fill('Farhana Rahman');
  await page.getByLabel('Bangladesh mobile number *').fill(phone);
  await page.getByLabel('Division *').selectOption('Dhaka');
  await page.getByLabel('District *').selectOption('Dhaka');
  await page.getByLabel('Area / Thana *').selectOption({ label: 'Another area in Dhaka' });
  await page.getByLabel('Area name *').fill('Dhanmondi');
  await page.getByLabel('Street, house and flat *').fill('House 14, Road 7/A');
  await page.getByRole('button', { name: 'Place COD order — ৳1,280' }).click(); // ৳80 delivery
  await expect(page.getByRole('heading', { name: 'Thank you for your order' })).toBeVisible();
  return new URL(page.url()).pathname.split('/').at(-1)!;
}

export async function buy(page: Page, slug: string, phone = randomPhone()) {
  const bag = await addToBag(page, slug);
  await bag.getByRole('link', { name: 'Proceed to COD Checkout' }).click();
  return checkOut(page, phone);
}

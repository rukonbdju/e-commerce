import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { addToBag, expect, test } from './test';

const WCAG_AA = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

async function expectAccessible(page: Page) {
  await page.waitForLoadState('networkidle');
  const { violations } = await new AxeBuilder({ page }).withTags(WCAG_AA).analyze();
  const summary = violations.map(({ id, nodes }) => ({
    id,
    nodes: nodes.map(({ html, failureSummary }) => `${html.slice(0, 200)} ${failureSummary}`),
  }));
  expect(summary, page.url()).toEqual([]);
}

for (const path of [
  '/',
  '/categories/footwear',
  '/search?q=runner',
  '/products/city-runner',
  '/cart',
  '/track-order',
  '/contact',
  '/login',
  '/register',
]) {
  test(`${path} meets WCAG 2.1 AA`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeAttached();
    await expectAccessible(page);
  });
}

test('the bag and checkout meet WCAG 2.1 AA', async ({ page }) => {
  const bag = await addToBag(page, 'city-runner');
  await expectAccessible(page);
  await bag.getByRole('link', { name: 'Proceed to COD Checkout' }).click();
  await expect(page.getByLabel('Full name *')).toBeVisible();
  await expectAccessible(page);
  await page.goto('/cart');
  await expect(page.getByRole('list', { name: 'Items in your bag' })).toBeVisible();
  await expectAccessible(page);
});

test('the admin pages meet WCAG 2.1 AA', async ({ adminPage }) => {
  for (const path of [
    '/admin',
    '/admin/orders',
    '/admin/products',
    '/admin/banners',
    '/admin/reports',
  ]) {
    await adminPage.goto(path);
    await expectAccessible(adminPage);
  }
});

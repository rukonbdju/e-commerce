import { readFile } from 'node:fs/promises';
import { buy, expect, test, unique } from './test';

test('the dashboard confirms an order, and the CSV report has it', async ({
  page,
  admin,
  adminPage,
}) => {
  const product = await admin.createProduct({ name: unique('Ledger Loafer'), stock: 5 });
  const orderNumber = await buy(page, product.slug);

  await adminPage.goto('/admin');
  const confirm = adminPage.getByRole('button', { name: `Confirm order ${orderNumber}` });
  await confirm.click();
  await expect(confirm).toBeHidden();

  await adminPage.goto('/admin/reports');
  await expect(adminPage.getByRole('table', { name: 'Orders by status' })).toBeVisible();
  const download = adminPage.waitForEvent('download');
  await adminPage.getByRole('button', { name: 'Export CSV' }).click();
  const csv = await readFile(await (await download).path());
  expect([...csv.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf]); // Excel needs it for UTF-8
  expect(csv.toString()).toContain(orderNumber);
});

test('every admin page opens', async ({ adminPage }) => {
  const links = adminPage.getByRole('navigation').getByRole('link');
  const paths = await links.evaluateAll((all) =>
    all.map((link) => (link as HTMLAnchorElement).pathname),
  );
  expect(paths.length).toBeGreaterThanOrEqual(12);
  for (const path of paths) {
    await adminPage.goto(path);
    await expect(adminPage.getByRole('heading', { level: 1 })).toBeVisible();
    await adminPage.waitForLoadState('networkidle');
    await expect(adminPage.getByText('Loading…')).toHaveCount(0);
    await expect(adminPage.getByRole('main').getByRole('alert')).toHaveCount(0);
  }
});

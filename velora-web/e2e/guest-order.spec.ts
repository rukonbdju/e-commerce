import { addToBag, buy, expect, randomPhone, test, unique } from './test';

test('a guest orders and tracks a product, and the admin delivers it', async ({
  page,
  admin,
  adminPage,
}) => {
  test.setTimeout(120_000);
  const product = await admin.createProduct({ name: unique('Trail Walker'), stock: 5 });
  const phone = randomPhone();

  await page.goto('/categories/footwear');
  await page.getByRole('link', { name: product.name }).first().click();
  await expect(page.getByRole('heading', { level: 1, name: product.name })).toBeVisible();

  const orderNumber = await buy(page, product.slug, phone);
  expect(await product.stockNow()).toBe(4);

  const progress = page.getByRole('list', { name: 'Progress' });
  const track = async () => {
    await page.goto('/track-order');
    await page.getByLabel('Order number').fill(orderNumber);
    await page.getByLabel('Mobile number used for the order').fill(phone);
    await page.getByRole('button', { name: 'Track order' }).click();
    await expect(page.getByText(product.name)).toBeVisible();
  };
  await track();
  await expect(progress.locator('[aria-current=step]')).toContainText('Pending');

  await adminPage.goto(`/admin/orders?q=${orderNumber}`);
  await adminPage.getByRole('link', { name: orderNumber }).click();
  const status = adminPage.getByRole('region', { name: 'Order status' });
  const cash = adminPage.getByRole('region', { name: 'Cash collection' });
  for (const next of ['Confirmed', 'Processing', 'Shipped', 'Delivered']) {
    await status.getByLabel('New status').selectOption({ label: next });
    if (next === 'Shipped') await status.getByLabel('Courier name').fill('Pathao');
    await status.getByRole('button', { name: 'Update status' }).click();
    await expect(status.getByText(`Current: ${next}`)).toBeVisible();
  }
  await cash.getByRole('button', { name: 'Mark cash collected' }).click();
  await expect(cash.getByText('৳1,280')).toBeVisible();

  await track();
  await expect(progress.locator('[aria-current=step]')).toContainText('Delivered');
  await expect(page.getByText('Pathao')).toBeVisible();
  expect(await product.stockNow()).toBe(4);
});

test('cancelling the order for the last item puts it back on sale', async ({
  page,
  admin,
  adminPage,
}) => {
  const product = await admin.createProduct({ name: unique('Court Classic'), stock: 1 });
  const orderNumber = await buy(page, product.slug);
  expect(await product.stockNow()).toBe(0);
  await page.goto(`/products/${product.slug}`);
  await expect(page.getByText('Out of Stock').first()).toBeVisible();

  await adminPage.goto(`/admin/orders?q=${orderNumber}`);
  await adminPage.getByRole('link', { name: orderNumber }).click();
  const status = adminPage.getByRole('region', { name: 'Order status' });
  await status.getByLabel('New status').selectOption({ label: 'Cancelled' });
  await status.getByRole('button', { name: 'Update status' }).click();
  await adminPage.getByRole('dialog').getByRole('button', { name: 'Change status' }).click();
  await expect(status.getByText('This order is closed.')).toBeVisible();
  expect(await product.stockNow()).toBe(1);
  await addToBag(page, product.slug);
});

test('the checkout rejects a wrong phone number (TC-CHK-02)', async ({ page, admin }) => {
  const product = await admin.createProduct({ name: unique('Canvas Slip'), stock: 3 });
  const bag = await addToBag(page, product.slug);
  await bag.getByRole('link', { name: 'Proceed to COD Checkout' }).click();
  const phone = page.getByLabel('Bangladesh mobile number *');
  await phone.fill('01112345678');
  await phone.blur();
  await expect(phone).toHaveAttribute('aria-invalid', 'true');
});

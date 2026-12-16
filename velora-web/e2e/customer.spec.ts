import { buy, expect, randomPhone, test, unique } from './test';

test('a customer registers, saves, orders, cancels and reviews', async ({
  page,
  admin,
  adminPage,
}) => {
  test.setTimeout(120_000);
  const product = await admin.createProduct({ name: unique('Meadow Runner'), stock: 5 });
  const phone = randomPhone();

  // The heart asks guests to log in.
  await page.goto(`/products/${product.slug}`);
  const heart = page.getByRole('button', { name: `Add ${product.name} to wishlist` }).first();
  await heart.click();
  await page.waitForURL(/\/login/);

  await page.goto(`/register?next=/products/${product.slug}`);
  await page.getByLabel('Full name').fill('Farhana Rahman');
  await page.getByLabel('Email').fill(`farhana-${phone}@example.com`);
  await page.getByLabel('Bangladesh mobile number').fill(phone);
  await page.getByLabel('Password', { exact: true }).fill('Password123');
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.waitForURL(`**/products/${product.slug}`);

  await heart.click();
  await expect(heart).toHaveAttribute('aria-pressed', 'true');
  await page.goto('/account/wishlist');
  await expect(page.getByRole('link', { name: product.name }).first()).toBeVisible();

  const cancelled = await buy(page, product.slug, phone);
  expect(await product.stockNow()).toBe(4);
  await page.goto('/account/orders');
  await page.getByRole('link', { name: cancelled }).first().click();
  await page.getByRole('button', { name: 'Cancel order' }).click();
  await page.getByRole('button', { name: 'Yes, cancel it' }).click();
  await expect(page.getByText('Cancelled').first()).toBeVisible();
  expect(await product.stockNow()).toBe(5);

  // Only a delivered product can be reviewed.
  const delivered = await buy(page, product.slug, phone);
  await admin.moveOrder(delivered, 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED');
  await page.goto(`/products/${product.slug}`);
  await page.getByRole('button', { name: 'Write a review' }).click();
  await page.getByRole('radio', { name: '4 stars' }).check({ force: true });
  await page.getByLabel('Your review').fill('Light and <b>comfortable</b> for long walks.');
  await page.getByRole('button', { name: 'Submit review' }).click();
  await expect(page.getByText('Your review is waiting for approval.')).toBeVisible();

  await adminPage.goto('/admin/reviews');
  const review = adminPage.getByRole('region', { name: `Review of ${product.name}` });
  await review.getByRole('button', { name: 'Approve' }).click();
  await expect(review).toBeHidden();
  await expect(async () => {
    await page.reload();
    const text = page.getByText('Light and comfortable for long walks.');
    await expect(text).toBeVisible({ timeout: 2000 });
  }).toPass({ timeout: 20_000 });
});

test('guests are sent away from the admin area', async ({ page }) => {
  await page.goto('/admin/orders');
  await page.waitForURL(/\/admin\/login/);
});

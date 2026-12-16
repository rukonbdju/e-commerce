import { addToBag, buy, expect, randomPhone, test, unique } from './test';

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

test('an item added while the session is coming back stays in the bag', async ({ page, admin }) => {
  const product = await admin.createProduct({ name: unique('Dawn Walker'), stock: 5 });
  const phone = randomPhone();
  await page.goto('/register?next=/faq');
  await page.getByLabel('Full name').fill('Farhana Rahman');
  await page.getByLabel('Email').fill(`farhana-${phone}@example.com`);
  await page.getByLabel('Bangladesh mobile number').fill(phone);
  await page.getByLabel('Password', { exact: true }).fill('Password123');
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.waitForURL(({ pathname }) => pathname === '/faq');

  // The add leaves before the session is back, and is answered after it.
  const sent: string[] = [];
  page.on('request', (request) => {
    const path = request.url().split('/api/v1')[1];
    if (request.method() === 'POST' && path?.startsWith('/cart')) sent.push(path);
  });
  const addSent = page.waitForRequest(
    (request) => request.method() === 'POST' && request.url().endsWith('/cart/items'),
  );
  const restored = page.waitForResponse((response) => response.url().endsWith('/auth/refresh'));
  await page.route('**/auth/refresh', async (route) => {
    await addSent;
    await route.continue();
  });
  await page.route('**/cart/items', async (route) => {
    const response = await route.fetch();
    if (route.request().method() === 'POST') {
      await (await restored).finished();
      await page.waitForTimeout(300); // the page takes over the session
    }
    await route.fulfill({ response });
  });

  await addToBag(page, product.slug);
  await expect.poll(() => sent).toEqual(['/cart/items', '/cart/merge']);
  await page.goto('/cart');
  await expect(page.getByRole('link', { name: product.name }).first()).toBeVisible();
});

test('guests are sent away from the admin area', async ({ page }) => {
  await page.goto('/admin/orders');
  await page.waitForURL(/\/admin\/login/);
});

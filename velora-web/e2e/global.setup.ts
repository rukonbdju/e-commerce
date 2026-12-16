import { expect, test as setup } from '@playwright/test';
import { adminApi } from './admin-api';
import { WEB_SECRET, WEB_URL } from './environment';

setup('add the catalog', async ({ request }) => {
  const admin = await adminApi(request);
  const footwear = await admin.post('/admin/categories', { name: 'Footwear' });
  await admin.post('/admin/categories', { name: 'Sneakers', parentId: footwear.id });
  await admin.post('/admin/attributes/colors', { name: 'Black', hexCode: '#1A1A1A' });
  await admin.post('/admin/attributes/colors', { name: 'Navy', hexCode: '#1F2A44' });
  await admin.createProduct({ name: 'City Runner', stock: 50 });

  // The build had no API, so its pages are empty.
  const response = await request.post(`${WEB_URL}/api/revalidate`, {
    headers: { 'X-Revalidate-Secret': WEB_SECRET },
    data: { tags: ['settings', 'categories', 'products', 'home'] },
  });
  expect(response.ok()).toBe(true);
});

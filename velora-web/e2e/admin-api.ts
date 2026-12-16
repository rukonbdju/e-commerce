import type { APIRequestContext } from '@playwright/test';
import { ADMIN, API_URL } from './environment';

interface Row {
  id: number;
  name: string;
}

/** Rate limits are on, so each visitor needs an address of their own. */
export const randomIp = () =>
  `10.${[0, 0, 0].map(() => 1 + Math.floor(Math.random() * 250)).join('.')}`;

/** Prepares data faster than the admin pages would. */
export async function adminApi(request: APIRequestContext) {
  const visitor = { 'X-Forwarded-For': randomIp() };

  async function send<T>(method: 'get' | 'post' | 'patch', path: string, options: object) {
    const response = await request[method](API_URL + path, options);
    if (!response.ok()) throw new Error(`${method} ${path}: ${await response.text()}`);
    return ((await response.json()) as { data: T }).data;
  }

  const { accessToken } = await send<{ accessToken: string }>('post', '/auth/login', {
    headers: visitor,
    data: ADMIN,
  });
  const headers = { ...visitor, Authorization: `Bearer ${accessToken}` };
  const get = <T>(path: string) => send<T>('get', path, { headers });
  const post = <T = Row>(path: string, data: object) => send<T>('post', path, { headers, data });
  const patch = <T = Row>(path: string, data: object) => send<T>('patch', path, { headers, data });

  async function named(path: string, name: string) {
    const row = (await get<Row[]>(path)).find((item) => item.name === name);
    if (!row) throw new Error(`No ${name} in ${path}`);
    return row.id;
  }

  return {
    post,

    /** Published. Black EU 40 costs ৳1,200 and has this stock; navy EU 42 is sold out. */
    async createProduct({ name, stock }: { name: string; stock: number }) {
      const [categoryId, ageGroupId, eu40, eu42, black, navy] = await Promise.all([
        named('/admin/categories', 'Sneakers'),
        named('/admin/attributes/age-groups', 'Adults'),
        named('/admin/attributes/sizes', 'EU 40'),
        named('/admin/attributes/sizes', 'EU 42'),
        named('/admin/attributes/colors', 'Black'),
        named('/admin/attributes/colors', 'Navy'),
      ]);
      const product = await post<Row & { slug: string }>('/admin/products', {
        name,
        categoryId,
        ageGroupId,
        gender: 'UNISEX',
        productType: 'FOOTWEAR',
        description: 'A light everyday sneaker.',
        basePrice: 1200,
      });
      const sku = `SKU-${product.id}`;
      const variants = `/admin/products/${product.id}/variants`;
      const sold = { sizeId: eu40, colorId: black, sku: `${sku}-A`, price: 1200 };
      await post(variants, { ...sold, stockQuantity: stock });
      await post(variants, { sizeId: eu42, colorId: navy, sku: `${sku}-B`, price: 1350 });
      await patch(`/admin/products/${product.id}`, { status: 'ACTIVE' });

      /** How many of black EU 40 are left. */
      const stockNow = async () => {
        const rows = await get<{ sku: string; stockQuantity: number }[]>(
          `/admin/inventory?q=${sold.sku}`,
        );
        return rows.find((row) => row.sku === sold.sku)?.stockQuantity;
      };
      return { name, slug: product.slug, stockNow };
    },

    async moveOrder(orderNumber: string, ...statuses: string[]) {
      const [order] = await get<{ id: number }[]>(`/admin/orders?q=${orderNumber}`);
      for (const status of statuses) {
        await patch(`/admin/orders/${order!.id}/status`, { status });
      }
    },
  };
}

export type AdminApi = Awaited<ReturnType<typeof adminApi>>;

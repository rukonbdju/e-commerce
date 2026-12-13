import type { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import {
  AgeGroup,
  Category,
  Color,
  Product,
  ProductVariant,
  Size,
  User,
} from '../src/database/models';

type Method = 'get' | 'post' | 'patch' | 'delete';

export interface Body<T> {
  success: boolean;
  data: T;
  meta?: { page: number; limit: number; total: number; totalPages: number };
  error?: { code: string; message: string; details: unknown[] };
}

export interface Client {
  userId: number;
  /** The access token. */
  token: string;
  send<T = Record<string, unknown>>(
    method: Method,
    path: string,
    body?: object,
  ): Promise<{ status: number; body: Body<T> }>;
  /** Posts each content as a file named `photo.jpg`. */
  upload<T = unknown>(
    path: string,
    field: string,
    contents: Buffer[],
  ): Promise<{ status: number; body: Body<T> }>;
}

let ipCount = 0;

/** Sends requests as a new user with this role, from its own IP because rate limits are on. */
export async function createClient(
  app: INestApplication,
  role: 'ADMIN' | 'CUSTOMER' = 'ADMIN',
): Promise<Client> {
  ipCount += 1;
  const ip = `10.1.${Math.floor(ipCount / 250)}.${(ipCount % 250) + 1}`;
  const { id } = await User.create({
    fullName: 'Store Owner',
    email: `${role}-${ipCount}@example.com`,
    passwordHash: 'hash',
    role,
  });
  const token = await app.get(JwtService).signAsync({ sub: id, role });
  const headers = { Authorization: `Bearer ${token}`, 'X-Forwarded-For': ip };
  return {
    userId: id,
    token,
    async send<T>(method: Method, path: string, body?: object) {
      const agent = request(app.getHttpServer() as never);
      const res = await agent[method](`/api/v1${path}`).set(headers).send(body);
      return { status: res.status, body: res.body as Body<T> };
    },
    async upload<T>(path: string, field: string, contents: Buffer[]) {
      const req = request(app.getHttpServer() as never)
        .post(`/api/v1${path}`)
        .set(headers);
      for (const content of contents) req.attach(field, content, 'photo.jpg');
      const res = await req;
      return { status: res.status, body: res.body as Body<T> };
    },
  };
}

export async function createTaxonomy() {
  const footwear = await Category.create({ name: 'Footwear', slug: 'footwear' });
  const sneakers = await Category.create({
    name: 'Sneakers',
    slug: 'sneakers',
    parentId: footwear.id,
  });
  const clothing = await Category.create({ name: 'Clothing', slug: 'clothing' });
  const kids = await AgeGroup.create({ name: 'Kids', slug: 'kids', ageRangeLabel: '2-12 Years' });
  const adults = await AgeGroup.create({ name: 'Adults', slug: 'adults' });
  const eu30 = await Size.create({ name: 'EU 30', sizeGroup: 'FOOTWEAR', sortOrder: 1 });
  const eu31 = await Size.create({ name: 'EU 31', sizeGroup: 'FOOTWEAR', sortOrder: 2 });
  const black = await Color.create({ name: 'Black', hexCode: '#1A1A1A' });
  const navy = await Color.create({ name: 'Navy', hexCode: '#1F2A44' });
  return { footwear, sneakers, clothing, kids, adults, eu30, eu31, black, navy };
}

export type Taxonomy = Awaited<ReturnType<typeof createTaxonomy>>;

export const createProduct = (
  { sneakers, kids }: Taxonomy,
  values: Partial<Product['_creationAttributes']> = {},
) =>
  Product.create({
    name: 'Air Runner Kids Sneaker',
    slug: 'air-runner-kids-sneaker',
    categoryId: sneakers.id,
    ageGroupId: kids.id,
    gender: 'UNISEX',
    productType: 'FOOTWEAR',
    description: 'Lightweight mesh sneaker.',
    basePrice: 3850,
    status: 'ACTIVE',
    ...values,
  });

export const createVariant = (
  { eu30, black }: Taxonomy,
  values: Partial<ProductVariant['_creationAttributes']> & { productId: number; sku: string },
) => ProductVariant.create({ sizeId: eu30.id, colorId: black.id, price: 3850, ...values });

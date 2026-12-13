import { NotFoundError } from '@imagekit/nodejs';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { type Product, ProductImage } from '../src/database/models';
import type { FileStore } from '../src/modules/media/media.service';
import {
  createClient,
  createProduct,
  createTaxonomy,
  type Client,
  type Taxonomy,
} from './catalog-fixtures';
import { createTestApp, getSequelize, truncateTables } from './test-utils';

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0]);
const MB = 1024 * 1024;

const failure = (status: number, code: string) => ({
  status,
  body: { success: false, error: { code } },
});

describe('Product images', () => {
  const upload = jest.fn<ReturnType<FileStore['upload']>, Parameters<FileStore['upload']>>();
  const remove = jest.fn<ReturnType<FileStore['delete']>, Parameters<FileStore['delete']>>();
  let app: NestExpressApplication;
  let admin: Client;
  let taxonomy: Taxonomy;
  let product: Product;
  let path: string;

  const send = (count: number, content = JPEG, field = 'images') =>
    admin.upload<ProductImage[]>(
      path,
      field,
      Array.from({ length: count }, () => content),
    );

  /** What a visitor would see: [file ID, is primary], in gallery order. */
  const gallery = async () => {
    const { body } = await admin.send<{ images: ProductImage[] }>(
      'get',
      `/admin/products/${product.id}`,
    );
    return body.data.images.map(({ imagekitFileId, isPrimary }) => [imagekitFileId, isPrimary]);
  };

  beforeAll(async () => {
    app = await createTestApp({ fileStore: { upload, delete: remove } });
  });

  beforeEach(async () => {
    jest.resetAllMocks();
    let count = 0;
    upload.mockImplementation(() => {
      count += 1;
      return Promise.resolve({ fileId: `file-${count}`, url: `https://ik.test/${count}.jpg` });
    });
    remove.mockResolvedValue(undefined);
    await truncateTables(getSequelize(app));
    admin = await createClient(app);
    taxonomy = await createTaxonomy();
    product = await createProduct(taxonomy);
    path = `/admin/products/${product.id}/images`;
  });

  afterAll(() => app?.close());

  it('is for admins only', async () => {
    const customer = await createClient(app, 'CUSTOMER');
    expect(await customer.upload(path, 'images', [JPEG])).toMatchObject(failure(403, 'FORBIDDEN'));
    expect(upload).not.toHaveBeenCalled();
  });

  describe('upload', () => {
    it('saves images after the existing ones and makes the first one primary', async () => {
      const first = await send(2);
      expect(first).toMatchObject({
        status: 201,
        body: {
          data: [
            {
              imagekitFileId: 'file-1',
              url: 'https://ik.test/1.jpg',
              sortOrder: 0,
              isPrimary: true,
            },
            { imagekitFileId: 'file-2', sortOrder: 1, isPrimary: false },
          ],
        },
      });
      expect((await send(1)).body.data).toMatchObject([{ sortOrder: 2, isPrimary: false }]);
      expect(upload.mock.calls[0]![0]).toMatchObject({
        folder: `/velora/products/${product.id}`,
        fileName: 'air-runner-kids-sneaker.jpg',
      });
    });

    it('keeps one primary image when uploads overlap', async () => {
      await Promise.all([send(2), send(2)]);
      const images = await ProductImage.findAll();
      expect(images.filter(({ isPrimary }) => isPrimary)).toHaveLength(1);
      expect(images.map(({ sortOrder }) => sortOrder).sort()).toEqual([0, 1, 2, 3]);
    });

    it.each<[string, () => ReturnType<typeof send>, string]>([
      ['no files', () => send(0), 'NO_IMAGES'],
      ['9 files', () => send(9), 'BAD_REQUEST'],
      ['another field name', () => send(1, JPEG, 'photos'), 'BAD_REQUEST'],
      [
        'a file over 5 MB',
        () => send(1, Buffer.concat([JPEG, Buffer.alloc(5 * MB)])),
        'IMAGE_TOO_LARGE',
      ],
      ['a file that is not an image', () => send(1, Buffer.from('<svg/>')), 'INVALID_IMAGE'],
    ])('rejects %s without calling ImageKit', async (_case, request, code) => {
      expect(await request()).toMatchObject(failure(400, code));
      expect(upload).not.toHaveBeenCalled();
    });

    it('accepts a file of exactly 5 MB', async () => {
      const content = Buffer.concat([JPEG, Buffer.alloc(5 * MB - JPEG.length)]);
      expect((await send(1, content)).status).toBe(201);
    });

    it('rejects an unknown product without calling ImageKit', async () => {
      path = '/admin/products/999/images';
      expect(await send(1)).toMatchObject(failure(404, 'PRODUCT_NOT_FOUND'));
      expect(upload).not.toHaveBeenCalled();
    });

    it('saves nothing when ImageKit fails', async () => {
      upload.mockRejectedValueOnce(new Error('down'));
      expect(await send(2)).toMatchObject(failure(502, 'MEDIA_UNAVAILABLE'));
      expect(remove.mock.calls.map(([fileId]) => fileId)).toEqual(['file-1']);
      expect(await ProductImage.count()).toBe(0);
    });

    it('removes the uploaded files when the product is deleted meanwhile', async () => {
      upload.mockImplementationOnce(async () => {
        await product.destroy();
        return { fileId: 'late', url: 'https://ik.test/late.jpg' };
      });
      expect(await send(1)).toMatchObject(failure(404, 'PRODUCT_NOT_FOUND'));
      expect(remove.mock.calls.map(([fileId]) => fileId)).toEqual(['late']);
    });
  });

  describe('update', () => {
    it('moves the primary flag, reorders and describes', async () => {
      const [, second, third] = (await send(3)).body.data;
      const body = { isPrimary: true, altText: 'Side view', colorId: taxonomy.navy.id };
      expect(await admin.send('patch', `${path}/${third!.id}`, body)).toMatchObject({
        status: 200,
        body: { data: body },
      });
      await admin.send('patch', `${path}/${second!.id}`, { sortOrder: 0 });
      await admin.send('patch', `${path}/${second!.id}`, { altText: null });
      expect(await gallery()).toEqual([
        ['file-3', true],
        ['file-1', false],
        ['file-2', false],
      ]);
    });

    it('rejects bad values', async () => {
      const [image] = (await send(1)).body.data;
      const url = `${path}/${image!.id}`;
      // Unsetting the primary image would leave none; another image must take over instead.
      for (const body of [{ isPrimary: false }, { sortOrder: -1 }, { url: 'https://evil.test' }]) {
        expect(await admin.send('patch', url, body)).toMatchObject(
          failure(400, 'VALIDATION_ERROR'),
        );
      }
      expect(await admin.send('patch', url, { colorId: 999 })).toMatchObject(
        failure(400, 'INVALID_REFERENCE'),
      );
    });

    it("does not touch another product's image", async () => {
      const [image] = (await send(1)).body.data;
      const other = await createProduct(taxonomy, { slug: 'other' });
      const url = `/admin/products/${other.id}/images/${image!.id}`;
      const missing = failure(404, 'PRODUCT_IMAGE_NOT_FOUND');
      expect(await admin.send('patch', url, { isPrimary: true })).toMatchObject(missing);
      expect(await admin.send('delete', url)).toMatchObject(missing);
      expect(remove).not.toHaveBeenCalled();
    });
  });

  describe('delete', () => {
    it('removes the file and the row, and the next image becomes primary', async () => {
      const [first] = (await send(3)).body.data;
      expect((await admin.send('delete', `${path}/${first!.id}`)).status).toBe(200);
      expect(remove.mock.calls.map(([fileId]) => fileId)).toEqual(['file-1']);
      expect(await gallery()).toEqual([
        ['file-2', true],
        ['file-3', false],
      ]);
    });

    it('works when the file is already gone from ImageKit', async () => {
      const [image] = (await send(1)).body.data;
      remove.mockRejectedValueOnce(new NotFoundError(404, {}, 'gone', new Headers()));
      expect((await admin.send('delete', `${path}/${image!.id}`)).status).toBe(200);
      expect(await gallery()).toEqual([]);
    });

    it('keeps the row when ImageKit fails, so it can be retried', async () => {
      const [image] = (await send(1)).body.data;
      remove.mockRejectedValueOnce(new Error('down'));
      expect(await admin.send('delete', `${path}/${image!.id}`)).toMatchObject(
        failure(502, 'MEDIA_UNAVAILABLE'),
      );
      expect(await gallery()).toEqual([['file-1', true]]);
    });
  });
});

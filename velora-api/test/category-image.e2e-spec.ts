import type { NestExpressApplication } from '@nestjs/platform-express';
import { Category } from '../src/database/models';
import type { FileStore } from '../src/modules/media/media.service';
import { createClient, createProduct, createTaxonomy, type Client } from './catalog-fixtures';
import { createTestApp, getSequelize, truncateTables } from './test-utils';

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0]);

const failure = (status: number, code: string) => ({
  status,
  body: { success: false, error: { code } },
});

describe('Category image', () => {
  const upload = jest.fn<ReturnType<FileStore['upload']>, Parameters<FileStore['upload']>>();
  const remove = jest.fn<ReturnType<FileStore['delete']>, Parameters<FileStore['delete']>>();
  let app: NestExpressApplication;
  let admin: Client;
  let category: Category;
  let path: string;

  const send = (contents = [JPEG]) => admin.upload<Category>(path, 'image', contents);
  const removed = () => remove.mock.calls.map(([fileId]) => fileId);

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
    category = await Category.create({ name: 'Baby', slug: 'baby' });
    path = `/admin/categories/${category.id}/image`;
  });

  afterAll(() => app?.close());

  it('is for admins only', async () => {
    const customer = await createClient(app, 'CUSTOMER');
    expect(await customer.upload(path, 'image', [JPEG])).toMatchObject(failure(403, 'FORBIDDEN'));
    expect(await customer.send('delete', path)).toMatchObject(failure(403, 'FORBIDDEN'));
    expect(upload).not.toHaveBeenCalled();
  });

  it('saves the image, then replaces it and deletes the old file', async () => {
    expect(await send()).toMatchObject({
      status: 201,
      body: { data: { id: category.id, imageUrl: 'https://ik.test/1.jpg' } },
    });
    expect(upload.mock.calls[0]![0]).toMatchObject({
      folder: `/velora/categories/${category.id}`,
      fileName: 'baby.jpg',
    });
    expect(remove).not.toHaveBeenCalled();

    expect((await send()).body.data).toMatchObject({ imageUrl: 'https://ik.test/2.jpg' });
    expect(removed()).toEqual(['file-1']);
  });

  it('rejects bad uploads without calling ImageKit', async () => {
    expect(await send([])).toMatchObject(failure(400, 'NO_IMAGES'));
    expect(await send([JPEG, JPEG])).toMatchObject(failure(400, 'BAD_REQUEST'));
    expect(await send([Buffer.from('<svg/>')])).toMatchObject(failure(400, 'INVALID_IMAGE'));
    expect(await send([Buffer.concat([JPEG, Buffer.alloc(5 * 1024 * 1024)])])).toMatchObject(
      failure(400, 'IMAGE_TOO_LARGE'),
    );
    path = '/admin/categories/999/image';
    expect(await send()).toMatchObject(failure(404, 'CATEGORY_NOT_FOUND'));
    expect(upload).not.toHaveBeenCalled();
  });

  it('keeps the current image when ImageKit fails', async () => {
    await send();
    upload.mockRejectedValueOnce(new Error('down'));
    expect(await send()).toMatchObject(failure(502, 'MEDIA_UNAVAILABLE'));
    expect((await category.reload()).imagekitFileId).toBe('file-1');
    expect(remove).not.toHaveBeenCalled();
  });

  it('removes the uploaded file when the category is deleted meanwhile', async () => {
    upload.mockImplementationOnce(async () => {
      await category.destroy();
      return { fileId: 'late', url: 'https://ik.test/late.jpg' };
    });
    expect(await send()).toMatchObject(failure(404, 'CATEGORY_NOT_FOUND'));
    expect(removed()).toEqual(['late']);
  });

  it('leaves no orphaned file when replacements overlap', async () => {
    await Promise.all([send(), send(), send()]);
    const { imagekitFileId } = await category.reload();
    expect([...removed(), imagekitFileId].sort()).toEqual(['file-1', 'file-2', 'file-3']);
  });

  it('deletes the image, and can be retried when ImageKit fails', async () => {
    await send();
    remove.mockRejectedValueOnce(new Error('down'));
    expect(await admin.send('delete', path)).toMatchObject(failure(502, 'MEDIA_UNAVAILABLE'));
    expect((await category.reload()).imagekitFileId).toBe('file-1');

    expect(await admin.send('delete', path)).toMatchObject({
      status: 200,
      body: { data: { imageUrl: null, imagekitFileId: null } },
    });
    expect((await admin.send('delete', path)).status).toBe(200); // nothing left to delete
    expect(removed()).toEqual(['file-1', 'file-1']);
  });

  it('deletes the file along with the category, unless the category is in use', async () => {
    await send();
    expect((await admin.send('delete', `/admin/categories/${category.id}`)).status).toBe(200);
    expect(removed()).toEqual(['file-1']);

    const taxonomy = await createTaxonomy();
    await createProduct(taxonomy);
    await taxonomy.sneakers.update({ imagekitFileId: 'kept', imageUrl: 'https://ik.test/k.jpg' });
    expect(await admin.send('delete', `/admin/categories/${taxonomy.sneakers.id}`)).toMatchObject(
      failure(409, 'RECORD_IN_USE'),
    );
    expect(removed()).toEqual(['file-1']);
  });
});

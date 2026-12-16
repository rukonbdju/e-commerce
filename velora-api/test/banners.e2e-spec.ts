import type { NestExpressApplication } from '@nestjs/platform-express';
import { Banner } from '../src/database/models';
import type { FileStore } from '../src/modules/media/media.service';
import { createClient, type Client } from './catalog-fixtures';
import { createTestApp, getSequelize, truncateTables } from './test-utils';

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0]);
const PATH = '/admin/banners';

const failure = (status: number, code: string) => ({
  status,
  body: { success: false, error: { code } },
});

describe('Home page banners', () => {
  const upload = jest.fn<ReturnType<FileStore['upload']>, Parameters<FileStore['upload']>>();
  const remove = jest.fn<ReturnType<FileStore['delete']>, Parameters<FileStore['delete']>>();
  const sendTags = jest.fn<Promise<void>, [string[]]>();
  let app: NestExpressApplication;
  let admin: Client;

  const create = async (values: object = {}) =>
    (await admin.send<Banner>('post', PATH, { name: 'Eid sale', link: '/search', ...values })).body
      .data;
  const removed = () => remove.mock.calls.map(([fileId]) => fileId);

  beforeAll(async () => {
    app = await createTestApp({ fileStore: { upload, delete: remove }, sendTags });
  });

  beforeEach(async () => {
    jest.resetAllMocks();
    let count = 0;
    upload.mockImplementation(() => {
      count += 1;
      return Promise.resolve({ fileId: `file-${count}`, url: `https://ik.test/${count}.jpg` });
    });
    remove.mockResolvedValue(undefined);
    sendTags.mockResolvedValue(undefined);
    await truncateTables(getSequelize(app));
    admin = await createClient(app);
  });

  afterAll(() => app?.close());

  it('is managed by admins only', async () => {
    const { id } = await create();
    const customer = await createClient(app, 'CUSTOMER');
    for (const request of [
      customer.send('get', PATH),
      customer.send('post', PATH, { name: 'X', link: '/' }),
      customer.send('patch', `${PATH}/${id}`, { name: 'X' }),
      customer.send('delete', `${PATH}/${id}`),
      customer.upload(`${PATH}/${id}/image`, 'image', [JPEG]),
      customer.send('delete', `${PATH}/${id}/mobile-image`),
    ]) {
      expect(await request).toMatchObject(failure(403, 'FORBIDDEN'));
    }
  });

  it('creates, changes, lists and deletes banners, and clears the home page', async () => {
    const second = await create({ name: 'Winter', sortOrder: 2 });
    const first = await create({ sortOrder: 1 });
    expect(first).toMatchObject({ isActive: true, imageUrl: null, mobileImageUrl: null });

    const changed = await admin.send('patch', `${PATH}/${first.id}`, { link: '/categories/shoes' });
    expect(changed).toMatchObject({ status: 200, body: { data: { link: '/categories/shoes' } } });
    expect((await admin.send<Banner[]>('get', PATH)).body.data.map(({ id }) => id)).toEqual([
      first.id,
      second.id,
    ]);
    expect((await admin.send('delete', `${PATH}/${second.id}`)).status).toBe(200);
    expect(await Banner.count()).toBe(1);
    expect(sendTags.mock.calls).toEqual(Array(4).fill([['home']]));
  });

  it('links only to pages of this shop', async () => {
    const send = (link: unknown) => admin.send('post', PATH, { name: 'Eid sale', link });
    for (const link of ['/', '/categories/shoes', '/search?onSale=true&sort=newest']) {
      expect((await send(link)).status).toBe(201);
    }
    for (const link of [
      undefined,
      null,
      '',
      'categories/shoes',
      'https://evil.test',
      '//evil.test',
      '/\\evil.test',
      '/.//evil.test',
      'javascript:alert(1)',
    ]) {
      expect(await send(link)).toMatchObject(failure(400, 'VALIDATION_ERROR'));
    }
  });

  it('shows visitors the active banners that have a picture, in order', async () => {
    const last = await create({ name: 'Last', sortOrder: 2 });
    const first = await create({ name: 'First', sortOrder: 1 });
    const hidden = await create({ name: 'Hidden', isActive: false });
    await create({ name: 'No picture' });
    for (const { id } of [last, first, hidden]) {
      await admin.upload(`${PATH}/${id}/image`, 'image', [JPEG]);
    }
    await admin.upload(`${PATH}/${first.id}/mobile-image`, 'image', [JPEG]);

    const visitor = await createClient(app, 'CUSTOMER');
    const { status, body } = await visitor.send('get', '/banners');
    expect(status).toBe(200);
    expect(body.data).toEqual([
      {
        id: first.id,
        name: 'First',
        link: '/search',
        imageUrl: 'https://ik.test/2.jpg',
        mobileImageUrl: 'https://ik.test/4.jpg',
      },
      {
        id: last.id,
        name: 'Last',
        link: '/search',
        imageUrl: 'https://ik.test/1.jpg',
        mobileImageUrl: null,
      },
    ]);
  });

  it('replaces and removes each picture without touching the other', async () => {
    const { id } = await create();
    const image = `${PATH}/${id}/image`;
    await admin.upload(image, 'image', [JPEG]); // file-1
    await admin.upload(`${PATH}/${id}/mobile-image`, 'image', [JPEG]); // file-2
    expect((await admin.upload(image, 'image', [JPEG])).body.data).toMatchObject({
      imageUrl: 'https://ik.test/3.jpg',
      mobileImageUrl: 'https://ik.test/2.jpg',
    });
    expect(removed()).toEqual(['file-1']);

    expect((await admin.send('delete', `${PATH}/${id}/mobile-image`)).body.data).toMatchObject({
      imageUrl: 'https://ik.test/3.jpg',
      mobileImageUrl: null,
    });
    expect(removed()).toEqual(['file-1', 'file-2']);
  });

  it('rejects bad uploads without calling ImageKit', async () => {
    const { id } = await create();
    const send = (path: string, contents: Buffer[]) => admin.upload(path, 'image', contents);
    expect(await send(`${PATH}/${id}/image`, [])).toMatchObject(failure(400, 'NO_IMAGES'));
    expect(await send(`${PATH}/${id}/mobile-image`, [Buffer.from('<svg/>')])).toMatchObject(
      failure(400, 'INVALID_IMAGE'),
    );
    expect(await send(`${PATH}/999/image`, [JPEG])).toMatchObject(failure(404, 'BANNER_NOT_FOUND'));
    expect(upload).not.toHaveBeenCalled();
  });

  it('deletes both files along with the banner', async () => {
    const { id } = await create();
    await admin.upload(`${PATH}/${id}/image`, 'image', [JPEG]);
    await admin.upload(`${PATH}/${id}/mobile-image`, 'image', [JPEG]);
    expect((await admin.send('delete', `${PATH}/${id}`)).status).toBe(200);
    expect(removed().sort()).toEqual(['file-1', 'file-2']);
  });
});

import { NotFoundError } from '@imagekit/nodejs';
import { MediaService, type FileStore } from './media.service';

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0]);
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
const WEBP = Buffer.from('RIFF\x10\0\0\0WEBPVP8 ', 'latin1');

describe('MediaService', () => {
  const upload = jest.fn<ReturnType<FileStore['upload']>, Parameters<FileStore['upload']>>();
  const remove = jest.fn<ReturnType<FileStore['delete']>, Parameters<FileStore['delete']>>();
  const media = new MediaService({ upload, delete: remove });

  const uploadAll = (...files: [string, Buffer][]) =>
    media.uploadImages(
      files.map(([originalname, buffer]) => ({ originalname, buffer })),
      { folder: '/velora/products/7', name: 'air-runner' },
    );

  beforeEach(() => {
    jest.resetAllMocks();
    let count = 0;
    upload.mockImplementation(() => {
      count += 1;
      return Promise.resolve({ fileId: `file-${count}`, url: `https://ik.test/${count}` });
    });
    remove.mockResolvedValue(undefined);
  });

  it('uploads images in order, named after their real type', async () => {
    expect(await uploadAll(['a.JPG', JPEG], ['b.png', PNG], ['c.webp', WEBP])).toEqual([
      { fileId: 'file-1', url: 'https://ik.test/1' },
      { fileId: 'file-2', url: 'https://ik.test/2' },
      { fileId: 'file-3', url: 'https://ik.test/3' },
    ]);
    expect(upload.mock.calls.map(([{ fileName }]) => fileName)).toEqual([
      'air-runner.jpg',
      'air-runner.png',
      'air-runner.webp',
    ]);
    const [{ file, folder }] = upload.mock.calls[0]!;
    expect(folder).toBe('/velora/products/7');
    expect(Buffer.from(await (file as File).arrayBuffer())).toEqual(JPEG);
  });

  it.each<[string, string, Buffer]>([
    ['HTML named as an image', 'x.jpg', Buffer.from('<html></html>')],
    ['a GIF', 'x.png', Buffer.from('GIF89a')],
    ['another RIFF format', 'x.webp', Buffer.from('RIFF\x10\0\0\0WAVEfmt ', 'latin1')],
    ['an empty file', 'x.jpg', Buffer.alloc(0)],
    ['an image with another extension', 'x.html', JPEG],
  ])('rejects %s before uploading anything', async (_case, name, buffer) => {
    await expect(uploadAll(['good.jpg', JPEG], [name, buffer])).rejects.toMatchObject({
      status: 400,
      response: { code: 'INVALID_IMAGE' },
    });
    expect(upload).not.toHaveBeenCalled();
  });

  it('removes the other files when one upload fails', async () => {
    upload.mockRejectedValueOnce(new Error('timeout'));
    await expect(uploadAll(['a.jpg', JPEG], ['b.jpg', JPEG])).rejects.toMatchObject({
      status: 502,
      response: { code: 'MEDIA_UNAVAILABLE' },
    });
    expect(remove.mock.calls.map(([fileId]) => fileId)).toEqual(['file-1']);
  });

  it('treats a file that is already gone as deleted', async () => {
    remove.mockRejectedValueOnce(new NotFoundError(404, {}, 'gone', new Headers()));
    await expect(media.deleteFile('file-1')).resolves.toBeUndefined();
  });

  it('responds 502 when a file cannot be deleted', async () => {
    remove.mockRejectedValueOnce(new Error('timeout'));
    await expect(media.deleteFile('file-1')).rejects.toMatchObject({ status: 502 });
  });
});

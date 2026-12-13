import { NotFoundError, toFile } from '@imagekit/nodejs';
import type { Files } from '@imagekit/nodejs/resources/files/files';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { apiError } from '../../common/api-error';

export const FILE_STORE = 'FILE_STORE';

/** The part of the ImageKit SDK we use; tests replace it. */
export interface FileStore {
  upload(
    ...args: Parameters<Files['upload']>
  ): Promise<Pick<Files.FileUploadResponse, 'fileId' | 'url'>>;
  delete(fileId: string): Promise<void>;
}

export interface StoredImage {
  fileId: string;
  url: string;
}

type UploadedFile = Pick<Express.Multer.File, 'originalname' | 'buffer'>;

/** Goes by the first bytes of the content, since the browser's type and name can be faked. */
function imageExtension({ originalname, buffer }: UploadedFile): string | null {
  if (!/\.(jpe?g|png|webp)$/i.test(originalname)) return null;
  const start = buffer.toString('latin1', 0, 12);
  if (start.startsWith('\xff\xd8\xff')) return 'jpg';
  if (start.startsWith('\x89PNG\r\n\x1a\n')) return 'png';
  if (/^RIFF[^]{4}WEBP$/.test(start)) return 'webp';
  return null;
}

@Injectable()
export class MediaService {
  private readonly logger = new Logger(MediaService.name);

  constructor(@Inject(FILE_STORE) private readonly store: FileStore) {}

  /** Uploads every file or none of them. */
  async uploadImages(
    files: UploadedFile[],
    { folder, name }: { folder: string; name: string },
  ): Promise<StoredImage[]> {
    const images = files.map((file) => {
      const extension = imageExtension(file);
      if (!extension) {
        throw apiError(400, 'INVALID_IMAGE', 'Only JPG, PNG and WebP images are allowed.', [
          { field: 'images', messages: [`${file.originalname} is not a JPG, PNG or WebP image.`] },
        ]);
      }
      return { buffer: file.buffer, fileName: `${name}.${extension}` };
    });

    const results = await Promise.allSettled(
      images.map(({ buffer, fileName }) => this.upload(buffer, fileName, folder)),
    );
    const stored = results.flatMap((result) =>
      result.status === 'fulfilled' ? [result.value] : [],
    );
    const failed = results.find((result) => result.status === 'rejected');
    if (failed) {
      await this.discard(stored);
      throw this.unavailable('upload', failed.reason);
    }
    return stored;
  }

  /** A file that is already gone counts as deleted. */
  async deleteFile(fileId: string): Promise<void> {
    try {
      await this.store.delete(fileId);
    } catch (error) {
      if (!(error instanceof NotFoundError)) throw this.unavailable(`delete ${fileId}`, error);
    }
  }

  /** Cleans up after a failure. Files that cannot be removed are logged, not thrown. */
  async discard(images: StoredImage[]): Promise<void> {
    await Promise.allSettled(images.map(({ fileId }) => this.deleteFile(fileId)));
  }

  private async upload(buffer: Buffer, fileName: string, folder: string): Promise<StoredImage> {
    // No retries: if only the response got lost, a second try would leave an orphaned file.
    const { fileId, url } = await this.store.upload(
      { file: await toFile(buffer, fileName), fileName, folder },
      { maxRetries: 0 },
    );
    if (!fileId || !url) throw new Error('ImageKit returned no file ID or URL');
    return { fileId, url };
  }

  private unavailable(action: string, reason: unknown) {
    const cause = reason instanceof Error ? reason.message : String(reason);
    this.logger.error(`ImageKit failed to ${action}: ${cause}`);
    return apiError(502, 'MEDIA_UNAVAILABLE', 'The image service failed. Please try again.');
  }
}

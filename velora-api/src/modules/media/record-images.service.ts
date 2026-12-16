import { Injectable } from '@nestjs/common';
import { InjectConnection } from '@nestjs/sequelize';
import type { Attributes, Model, ModelStatic, WhereOptions } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { apiError } from '../../common/api-error';
import { findOrFail } from '../../database/model-helpers';
import { MediaService, type StoredImage } from './media.service';

/** The two columns of a record that hold one image. */
export interface ImageColumns<M extends Model> {
  url: keyof Attributes<M>;
  fileId: keyof Attributes<M>;
}

/** Records with an image in their own columns. ImageKit is called outside transactions. */
@Injectable()
export class RecordImagesService {
  constructor(
    private readonly media: MediaService,
    @InjectConnection() private readonly sequelize: Sequelize,
  ) {}

  /** Replaces the current image, whose file goes last so the page never points at nothing. */
  async upload<M extends Model>(
    model: ModelStatic<M>,
    id: number,
    columns: ImageColumns<M>,
    files: Express.Multer.File[],
    target: (record: M) => { folder: string; name: string },
  ): Promise<M> {
    if (files.length === 0) throw apiError(400, 'NO_IMAGES', 'Choose an image.');
    const stored = await this.media.uploadImages(files, target(await findOrFail(model, id)));
    try {
      const { record, previous } = await this.save(model, id, columns, stored[0]!);
      await this.discard([previous]);
      return record;
    } catch (error) {
      await this.media.discard(stored);
      throw error;
    }
  }

  /** The file goes first: if that fails the row keeps it, so the admin can try again. */
  async remove<M extends Model>(
    model: ModelStatic<M>,
    id: number,
    { url, fileId }: ImageColumns<M>,
  ): Promise<M> {
    const record = await findOrFail(model, id);
    const file = record.get(fileId) as string | null;
    if (!file) return record;
    await this.media.deleteFile(file);
    // Leaves alone an image that was uploaded meanwhile.
    await model.update({ [url]: null, [fileId]: null } as Partial<Attributes<M>>, {
      where: { id, [fileId]: file } as unknown as WhereOptions<Attributes<M>>,
    });
    return findOrFail(model, id);
  }

  /** The row goes first: the database refuses when other rows use it. */
  async removeRecord<M extends Model>(
    model: ModelStatic<M>,
    id: number,
    images: ImageColumns<M>[],
  ): Promise<void> {
    const files = await this.sequelize.transaction(async (transaction) => {
      const record = await findOrFail(model, id, { transaction, lock: transaction.LOCK.UPDATE });
      await record.destroy({ transaction });
      return images.map(({ fileId }) => record.get(fileId) as string | null);
    });
    await this.discard(files);
  }

  private save<M extends Model>(
    model: ModelStatic<M>,
    id: number,
    columns: ImageColumns<M>,
    { fileId, url }: StoredImage,
  ) {
    return this.sequelize.transaction(async (transaction) => {
      const record = await findOrFail(model, id, { transaction, lock: transaction.LOCK.UPDATE });
      const previous = record.get(columns.fileId) as string | null;
      await record.update(
        { [columns.url]: url, [columns.fileId]: fileId } as Partial<Attributes<M>>,
        { transaction },
      );
      return { record, previous };
    });
  }

  private discard(fileIds: (string | null)[]): Promise<void> {
    return this.media.discard(fileIds.flatMap((fileId) => (fileId ? [{ fileId, url: '' }] : [])));
  }
}

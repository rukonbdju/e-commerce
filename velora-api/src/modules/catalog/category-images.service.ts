import { Injectable } from '@nestjs/common';
import { InjectConnection } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { apiError } from '../../common/api-error';
import { findOrFail } from '../../database/model-helpers';
import { Category } from '../../database/models';
import { MediaService, type StoredImage } from '../media/media.service';

/** One banner per category. ImageKit is called outside transactions, as for product images. */
@Injectable()
export class CategoryImagesService {
  constructor(
    private readonly media: MediaService,
    @InjectConnection() private readonly sequelize: Sequelize,
  ) {}

  /** Replaces the current image, whose file goes last so the page never points at nothing. */
  async upload(id: number, files: Express.Multer.File[]): Promise<Category> {
    if (files.length === 0) throw apiError(400, 'NO_IMAGES', 'Choose an image.');
    const { slug } = await findOrFail(Category, id);
    const stored = await this.media.uploadImages(files, {
      folder: `/velora/categories/${id}`,
      name: slug,
    });
    try {
      const { category, previous } = await this.save(id, stored[0]!);
      await this.discard(previous);
      return category;
    } catch (error) {
      await this.media.discard(stored);
      throw error;
    }
  }

  /** The file goes first: if that fails the row keeps it, so the admin can try again. */
  async remove(id: number): Promise<Category> {
    const category = await findOrFail(Category, id);
    const { imagekitFileId } = category;
    if (!imagekitFileId) return category;
    await this.media.deleteFile(imagekitFileId);
    // Leaves alone an image that was uploaded meanwhile.
    await Category.update(
      { imageUrl: null, imagekitFileId: null },
      { where: { id, imagekitFileId } },
    );
    return findOrFail(Category, id);
  }

  /** The row goes first: the database refuses when products or subcategories use it. */
  async removeCategory(id: number): Promise<void> {
    const fileId = await this.sequelize.transaction(async (transaction) => {
      const category = await findOrFail(Category, id, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      await category.destroy({ transaction });
      return category.imagekitFileId;
    });
    await this.discard(fileId);
  }

  private save(id: number, { fileId, url }: StoredImage) {
    return this.sequelize.transaction(async (transaction) => {
      const category = await findOrFail(Category, id, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      const previous = category.imagekitFileId;
      await category.update({ imageUrl: url, imagekitFileId: fileId }, { transaction });
      return { category, previous };
    });
  }

  private async discard(fileId: string | null): Promise<void> {
    if (fileId) await this.media.discard([{ fileId, url: '' }]);
  }
}

import { Injectable } from '@nestjs/common';
import { InjectConnection } from '@nestjs/sequelize';
import type { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { apiError } from '../../common/api-error';
import { definedOnly, findOrFail } from '../../database/model-helpers';
import { Product, ProductImage } from '../../database/models';
import { MediaService, type StoredImage } from '../media/media.service';
import type { UpdateProductImageDto } from './dto/product.dto';

/** ImageKit is called outside transactions, so a slow upload never holds a row lock. */
@Injectable()
export class ProductImagesService {
  constructor(
    private readonly media: MediaService,
    @InjectConnection() private readonly sequelize: Sequelize,
  ) {}

  async upload(productId: number, files: Express.Multer.File[]): Promise<ProductImage[]> {
    if (files.length === 0) throw apiError(400, 'NO_IMAGES', 'Choose at least one image.');
    const { slug } = await findOrFail(Product, productId);
    const stored = await this.media.uploadImages(files, {
      folder: `/velora/products/${productId}`,
      name: slug,
    });
    try {
      return await this.save(productId, stored);
    } catch (error) {
      await this.media.discard(stored);
      throw error;
    }
  }

  update(productId: number, id: number, dto: UpdateProductImageDto): Promise<ProductImage> {
    return this.withProductLock(productId, async (transaction) => {
      const image = await findOrFail(ProductImage, id, { where: { productId }, transaction });
      if (dto.isPrimary) {
        await ProductImage.update({ isPrimary: false }, { where: { productId }, transaction });
        image.isPrimary = false; // or Sequelize skips a flag that was already true
      }
      return image.update(definedOnly(dto), { transaction });
    });
  }

  /** The file goes first: if that fails the row stays, so the admin can try again. */
  async remove(productId: number, id: number): Promise<void> {
    const { imagekitFileId } = await findOrFail(ProductImage, id, { where: { productId } });
    await this.media.deleteFile(imagekitFileId);
    await this.withProductLock(productId, async (transaction) => {
      await ProductImage.destroy({ where: { id, productId }, transaction });
      await this.ensurePrimary(productId, transaction);
    });
  }

  private save(productId: number, stored: StoredImage[]): Promise<ProductImage[]> {
    return this.withProductLock(productId, async (transaction) => {
      const last = await ProductImage.max<number | null, ProductImage>('sortOrder', {
        where: { productId },
        transaction,
      });
      const start = last === null ? 0 : last + 1;
      const images: ProductImage[] = [];
      for (const [index, { fileId, url }] of stored.entries()) {
        const values = { productId, imagekitFileId: fileId, url, sortOrder: start + index };
        images.push(await ProductImage.create(values, { transaction }));
      }
      await this.ensurePrimary(productId, transaction);
      for (const image of images) await image.reload({ transaction });
      return images;
    });
  }

  /** Makes the first image primary when none is. */
  private async ensurePrimary(productId: number, transaction: Transaction): Promise<void> {
    const first = await ProductImage.findOne({
      where: { productId },
      order: [
        ['isPrimary', 'DESC'],
        ['sortOrder', 'ASC'],
        ['id', 'ASC'],
      ],
      transaction,
    });
    if (first && !first.isPrimary) await first.update({ isPrimary: true }, { transaction });
  }

  /** Image changes of one product run one at a time, so it keeps exactly one primary. */
  private withProductLock<T>(
    productId: number,
    change: (transaction: Transaction) => Promise<T>,
  ): Promise<T> {
    return this.sequelize.transaction(async (transaction) => {
      await findOrFail(Product, productId, { transaction, lock: transaction.LOCK.UPDATE });
      return change(transaction);
    });
  }
}

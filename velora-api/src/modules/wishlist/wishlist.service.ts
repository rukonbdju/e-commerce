import { Injectable } from '@nestjs/common';
import { findOrFail } from '../../database/model-helpers';
import { Product, Wishlist, WishlistItem } from '../../database/models';
import { CatalogService } from '../catalog/catalog.service';

/** Adding and removing may be repeated without harm. */
@Injectable()
export class WishlistService {
  constructor(private readonly catalog: CatalogService) {}

  /** Product cards, the last saved first. */
  async list(userId: number) {
    const items = await WishlistItem.findAll({
      attributes: ['productId'],
      include: [{ model: Wishlist, attributes: [], where: { userId } }],
      order: [['id', 'DESC']],
    });
    return this.catalog.cardsOf(items.map(({ productId }) => productId));
  }

  async add(userId: number, productId: number): Promise<{ productId: number }> {
    await findOrFail(Product, productId, { attributes: ['id'], where: { status: 'ACTIVE' } });
    // Ignoring duplicates makes two clicks at once harmless.
    await Wishlist.bulkCreate([{ userId }], { ignoreDuplicates: true });
    const wishlist = await Wishlist.findOne({ where: { userId }, rejectOnEmpty: true });
    await WishlistItem.bulkCreate([{ wishlistId: wishlist.id, productId }], {
      ignoreDuplicates: true,
    });
    return { productId };
  }

  async remove(userId: number, productId: number): Promise<{ productId: number }> {
    const wishlist = await Wishlist.findOne({ where: { userId } });
    if (wishlist) await WishlistItem.destroy({ where: { wishlistId: wishlist.id, productId } });
    return { productId };
  }
}

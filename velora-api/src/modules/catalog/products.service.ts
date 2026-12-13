import { Injectable } from '@nestjs/common';
import { InjectConnection } from '@nestjs/sequelize';
import { Op, type Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { apiError } from '../../common/api-error';
import { Page, pageWindow } from '../../common/pagination';
import { slugFor } from '../../common/utils/slug.util';
import { contains, definedOnly, findOrFail } from '../../database/model-helpers';
import {
  AgeGroup,
  Category,
  Color,
  Product,
  ProductAttribute,
  ProductVariant,
  Size,
} from '../../database/models';
import type { Actor } from '../audit/audit';
import { InventoryService } from '../inventory/inventory.service';
import type {
  CreateProductDto,
  CreateVariantDto,
  ProductAttributeDto,
  ProductQueryDto,
  UpdateProductDto,
  UpdateVariantDto,
} from './dto/product.dto';
import { productDetails, WITH_IMAGES } from './product-includes';

function assertSalePrice(price: number, salePrice: number | null | undefined): void {
  if (salePrice == null || salePrice < price) return;
  const message = 'The sale price must be lower than the price.';
  throw apiError(400, 'INVALID_SALE_PRICE', message, [{ field: 'salePrice', messages: [message] }]);
}

@Injectable()
export class ProductsService {
  constructor(
    private readonly inventory: InventoryService,
    @InjectConnection() private readonly sequelize: Sequelize,
  ) {}

  async list(query: ProductQueryDto) {
    const { q, status, categoryId } = query;
    const { rows, count } = await Product.findAndCountAll({
      attributes: ['id', 'name', 'slug', 'status', 'basePrice', 'isFeatured', 'updatedAt'],
      where: {
        ...(status && { status }),
        ...(categoryId && { categoryId }),
        ...(q && { [Op.or]: [{ name: contains(q) }, { id: await this.productIdsBySku(q) }] }),
      },
      include: [
        { model: Category, attributes: ['id', 'name'] },
        { model: AgeGroup, attributes: ['id', 'name'] },
        WITH_IMAGES,
        { model: ProductVariant, separate: true, attributes: ['productId', 'stockQuantity'] },
      ],
      order: [['id', 'DESC']],
      ...pageWindow(query),
    });
    const items = rows.map((product) => {
      const { variants = [], images = [], ...fields } = product.toJSON<Product>();
      return {
        ...fields,
        image: images[0] ?? null,
        variantCount: variants.length,
        totalStock: variants.reduce((sum, { stockQuantity }) => sum + stockQuantity, 0),
      };
    });
    return new Page(items, count, query);
  }

  get(id: number): Promise<Product> {
    return findOrFail(Product, id, { include: productDetails() });
  }

  async create({ attributes = [], ...dto }: CreateProductDto): Promise<Product> {
    const { id } = await this.sequelize.transaction(async (transaction) => {
      const product = await Product.create({ ...dto, slug: slugFor(dto) }, { transaction });
      await this.setAttributes(product.id, attributes, transaction);
      return product;
    });
    return this.get(id);
  }

  async update(id: number, { attributes, ...dto }: UpdateProductDto): Promise<Product> {
    await this.sequelize.transaction(async (transaction) => {
      const product = await this.lock(id, transaction);
      if (dto.status === 'ACTIVE' && product.status !== 'ACTIVE') {
        const where = { productId: id, isActive: true };
        if ((await ProductVariant.count({ where, transaction })) === 0) {
          throw apiError(400, 'NO_ACTIVE_VARIANT', 'Add an active variant before publishing.');
        }
      }
      await product.update(definedOnly(dto), { transaction });
      if (attributes) await this.setAttributes(id, attributes, transaction);
    });
    return this.get(id);
  }

  /** Soft delete: orders and the stock ledger still refer to the product. */
  async remove(id: number): Promise<void> {
    await (await findOrFail(Product, id)).destroy();
  }

  createVariant(
    productId: number,
    { stockQuantity = 0, ...dto }: CreateVariantDto,
    { adminId }: Actor,
  ): Promise<ProductVariant> {
    return this.sequelize.transaction(async (transaction) => {
      await this.lock(productId, transaction);
      assertSalePrice(dto.price, dto.salePrice);
      const variant = await ProductVariant.create({ ...dto, productId }, { transaction });
      if (stockQuantity > 0) {
        await this.inventory.applyChange(
          variant,
          {
            changeAmount: stockQuantity,
            movementType: 'MANUAL_RESTOCK',
            note: 'Opening stock',
            adminId,
          },
          transaction,
        );
      }
      return variant.reload({ include: [Size, Color], transaction });
    });
  }

  updateVariant(productId: number, id: number, dto: UpdateVariantDto): Promise<ProductVariant> {
    return this.sequelize.transaction(async (transaction) => {
      const variant = await findOrFail(ProductVariant, id, {
        where: { productId },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      variant.set(definedOnly(dto));
      assertSalePrice(variant.price, variant.salePrice);
      await variant.save({ transaction });
      return variant.reload({ include: [Size, Color], transaction });
    });
  }

  /** Only works before the variant has any stock history; after that, deactivate it. */
  async removeVariant(productId: number, id: number): Promise<void> {
    await (await findOrFail(ProductVariant, id, { where: { productId } })).destroy();
  }

  private lock(id: number, transaction: Transaction): Promise<Product> {
    return findOrFail(Product, id, { transaction, lock: transaction.LOCK.UPDATE });
  }

  private async productIdsBySku(q: string): Promise<number[]> {
    const variants = await ProductVariant.findAll({
      attributes: ['productId'],
      where: { sku: contains(q) },
      group: ['productId'],
    });
    return variants.map(({ productId }) => productId);
  }

  private async setAttributes(
    productId: number,
    attributes: ProductAttributeDto[],
    transaction: Transaction,
  ): Promise<void> {
    await ProductAttribute.destroy({ where: { productId }, transaction });
    await ProductAttribute.bulkCreate(
      attributes.map(({ key, value }) => ({ productId, key, value })),
      { transaction },
    );
  }
}

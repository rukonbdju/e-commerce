import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { InjectConnection } from '@nestjs/sequelize';
import { Op, Transaction, type WhereOptions } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { apiError } from '../../common/api-error';
import { toMoney } from '../../common/utils/money.util';
import {
  Brand,
  Cart,
  CartItem,
  Color,
  Product,
  ProductVariant,
  Size,
  type ProductImage,
} from '../../database/models';
import { WITH_IMAGES } from '../catalog/product-includes';
import { SettingsService } from '../settings/settings.service';
import type { CartOwner } from './cart-owner';
import type { AddCartItemDto, UpdateCartItemDto } from './cart.dto';

const GUEST_CART_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const PURGE_LIMIT = 100;

// With the default level, MariaDB 11.6+ refuses to add an item (error 1020) if an order changed
// its stock after the transaction's first read.
const READ_COMMITTED = { isolationLevel: Transaction.ISOLATION_LEVELS.READ_COMMITTED };

export type CartView = Awaited<ReturnType<CartService['view']>>;

// Also finds deleted products, so their items keep a name.
const WITH_PRODUCT = { model: Product, paranoid: false };

const guestExpiry = () => new Date(Date.now() + GUEST_CART_TTL_MS);

const isPublished = ({ isActive, product }: ProductVariant) =>
  isActive && product?.status === 'ACTIVE' && !product.isSoftDeleted();

/** How many can be sold: none when the product or variant is hidden. */
export const availableOf = (variant: ProductVariant) =>
  isPublished(variant) ? variant.stockQuantity : 0;

function toQuantity(value: unknown): number {
  if (typeof value === 'number' && Number.isSafeInteger(value) && value >= 1) return value;
  throw apiError(400, 'INVALID_QUANTITY', 'The quantity must be a whole number of at least 1.');
}

function assertInStock(variant: ProductVariant, requested: number): void {
  const available = availableOf(variant);
  if (requested <= available) return;
  throw apiError(
    409,
    'INSUFFICIENT_STOCK',
    available > 0 ? `Only ${available} in stock.` : 'This item is out of stock.',
    [{ variantId: variant.id, requested, available }],
  );
}

const itemNotFound = () =>
  apiError(404, 'CART_ITEM_NOT_FOUND', 'This item is no longer in your bag.');

const whereOwner = ({ userId, cartToken }: CartOwner): WhereOptions<Cart> =>
  userId ? { userId } : { cartToken: cartToken ?? '', expiresAt: { [Op.gt]: new Date() } };

/** The product's image in the variant's color, else its first one. */
export function imageOf({ product, colorId }: ProductVariant): ProductImage | undefined {
  const images = product?.images ?? [];
  return images.find((image) => image.colorId === colorId) ?? images[0];
}

function itemView({ id, quantity, variant }: CartItem) {
  const { product, size, color, price, salePrice, effectivePrice, sku } = variant!;
  const image = imageOf(variant!);
  const available = availableOf(variant!);
  return {
    id,
    variantId: variant!.id,
    sku,
    product: { id: product!.id, name: product!.name, slug: product!.slug },
    image: image ? { url: image.url, altText: image.altText } : null,
    size: size!.name,
    color: color!.name,
    price,
    salePrice,
    effectivePrice,
    quantity,
    lineTotal: toMoney(effectivePrice * quantity),
    available,
    stockWarning: quantity > available,
  };
}

/**
 * Carts never reserve stock; checkout checks it again. Changes lock the cart row first, which
 * makes them run one at a time per cart.
 */
@Injectable()
export class CartService {
  constructor(
    private readonly settings: SettingsService,
    @InjectConnection() private readonly sequelize: Sequelize,
  ) {}

  async view(owner: CartOwner) {
    const [{ freeDeliveryThreshold }, cart] = await Promise.all([
      this.settings.get(),
      Cart.findOne({ where: whereOwner(owner) }),
    ]);
    const rows = cart ? await this.loadItems(cart) : [];
    const items = rows.map(itemView);
    const subtotal = toMoney(
      items.reduce((sum, item) => sum + (item.available > 0 ? item.lineTotal : 0), 0),
    );
    return {
      cartToken: cart?.cartToken ?? null,
      itemsCount: items.reduce((sum, { quantity }) => sum + quantity, 0),
      subtotal,
      freeDeliveryThreshold,
      qualifiesForFreeDelivery: freeDeliveryThreshold !== null && subtotal >= freeDeliveryThreshold,
      amountToFreeDelivery: toMoney(Math.max(0, (freeDeliveryThreshold ?? 0) - subtotal)),
      items,
    };
  }

  /**
   * The items to order. In a transaction the cart and its variants stay locked, so the stock
   * and prices returned can be relied on until it ends.
   */
  async checkoutItems(owner: CartOwner, transaction?: Transaction): Promise<CartItem[]> {
    const cart = transaction
      ? await this.lock(owner, transaction)
      : await Cart.findOne({ where: whereOwner(owner) });
    if (!cart) return [];
    if (transaction) await this.lockVariants(cart, transaction);
    return this.loadItems(cart, transaction);
  }

  async add(owner: CartOwner, dto: AddCartItemDto): Promise<CartView> {
    const quantity = toQuantity(dto.quantity);
    const variant = await ProductVariant.findByPk(dto.variantId, { include: [WITH_PRODUCT] });
    if (!variant || !isPublished(variant)) {
      throw apiError(404, 'VARIANT_NOT_FOUND', 'This item is no longer available.');
    }
    assertInStock(variant, quantity); // before creating a cart for nothing
    const cartOwner = await this.ensureCart(owner);
    await this.change(cartOwner, async (cart, transaction) => {
      const item = await CartItem.findOne({
        where: { cartId: cart.id, variantId: variant.id },
        transaction,
      });
      const total = (item?.quantity ?? 0) + quantity;
      assertInStock(variant, total);
      if (item) await item.update({ quantity: total }, { transaction });
      else await this.createItem(cart, variant.id, total, transaction);
    });
    return this.view(cartOwner);
  }

  async update(owner: CartOwner, itemId: number, dto: UpdateCartItemDto): Promise<CartView> {
    const quantity = toQuantity(dto.quantity);
    await this.change(owner, async (cart, transaction) => {
      const item = await this.findItem(cart, itemId, transaction);
      const variant = await ProductVariant.findByPk(item.variantId, {
        include: [WITH_PRODUCT],
        rejectOnEmpty: true,
        transaction,
      });
      assertInStock(variant, quantity);
      await item.update({ quantity }, { transaction });
    });
    return this.view(owner);
  }

  async remove(owner: CartOwner, itemId: number): Promise<CartView> {
    await this.change(owner, async (cart, transaction) => {
      const item = await this.findItem(cart, itemId, transaction);
      await item.destroy({ transaction });
    });
    return this.view(owner);
  }

  /** Moves the guest's items to the customer's cart. Doing it again changes nothing. */
  async merge({ userId, cartToken }: CartOwner): Promise<CartView> {
    const customer = { userId };
    const guest = { cartToken };
    if (cartToken && (await Cart.count({ where: whereOwner(guest) })) > 0) {
      await this.ensureCart(customer);
      await this.sequelize.transaction(READ_COMMITTED, async (transaction) => {
        const guestCart = await this.lock(guest, transaction);
        const cart = guestCart && (await this.lock(customer, transaction));
        if (!cart) return; // another request merged it just now
        await this.moveItems(guestCart, cart, transaction);
        await guestCart.destroy({ transaction });
      });
    }
    return this.view(customer);
  }

  private async moveItems(from: Cart, to: Cart, transaction: Transaction): Promise<void> {
    const incoming = await CartItem.findAll({
      where: { cartId: from.id },
      include: [{ model: ProductVariant, required: true, include: [WITH_PRODUCT] }],
      order: ['variantId'],
      transaction,
    });
    const existing = await CartItem.findAll({ where: { cartId: to.id }, transaction });
    const byVariant = new Map(existing.map((item) => [item.variantId, item]));
    for (const { variantId, variant, quantity } of incoming) {
      const item = byVariant.get(variantId);
      const total = Math.min((item?.quantity ?? 0) + quantity, availableOf(variant!));
      if (total < 1) continue;
      if (item) await item.update({ quantity: total }, { transaction });
      else await this.createItem(to, variantId, total, transaction);
    }
  }

  private loadItems({ id: cartId }: Cart, transaction?: Transaction): Promise<CartItem[]> {
    return CartItem.findAll({
      where: { cartId },
      include: [
        {
          model: ProductVariant,
          required: true,
          include: [Size, Color, { ...WITH_PRODUCT, include: [Brand, WITH_IMAGES] }],
        },
      ],
      order: ['id'],
      transaction,
    });
  }

  /**
   * Everyone locks in the same order, so that orders can't deadlock: products before variants,
   * each by ID. Products are only shared, because order items refer to them.
   */
  private async lockVariants({ id: cartId }: Cart, transaction: Transaction): Promise<void> {
    const items = await CartItem.findAll({
      where: { cartId },
      include: [{ model: ProductVariant, attributes: ['productId'], required: true }],
      transaction,
    });
    await Product.findAll({
      attributes: ['id'],
      where: { id: items.map(({ variant }) => variant!.productId) },
      order: ['id'],
      paranoid: false,
      transaction,
      lock: transaction.LOCK.SHARE,
    });
    await ProductVariant.findAll({
      attributes: ['id'],
      where: { id: items.map(({ variantId }) => variantId) },
      order: ['id'],
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
  }

  private createItem(cart: Cart, variantId: number, quantity: number, transaction: Transaction) {
    return CartItem.create({ cartId: cart.id, variantId, quantity }, { transaction });
  }

  private async findItem(cart: Cart, id: number, transaction: Transaction): Promise<CartItem> {
    const item = await CartItem.findOne({ where: { id, cartId: cart.id }, transaction });
    if (!item) throw itemNotFound();
    return item;
  }

  /** Runs a change on the locked cart. A guest's cart then lasts another 30 days. */
  private change(
    owner: CartOwner,
    run: (cart: Cart, transaction: Transaction) => Promise<void>,
  ): Promise<void> {
    return this.sequelize.transaction(READ_COMMITTED, async (transaction) => {
      const cart = await this.lock(owner, transaction);
      if (!cart) throw itemNotFound();
      await run(cart, transaction);
      if (cart.cartToken) await cart.update({ expiresAt: guestExpiry() }, { transaction });
    });
  }

  private lock(owner: CartOwner, transaction: Transaction): Promise<Cart | null> {
    return Cart.findOne({
      where: whereOwner(owner),
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
  }

  /** Creates the cart if there is none yet, and returns how to find it. */
  private async ensureCart({ userId, cartToken }: CartOwner): Promise<CartOwner> {
    const owner = userId ? { userId } : { cartToken };
    if ((await Cart.count({ where: whereOwner(owner) })) > 0) return owner;
    if (userId) {
      // Another request may create it at the same moment.
      await Cart.bulkCreate([{ userId }], { ignoreDuplicates: true });
      return owner;
    }
    await this.purgeExpired();
    const token = randomUUID();
    await Cart.create({ cartToken: token, expiresAt: guestExpiry() });
    return { cartToken: token };
  }

  /** Finds the IDs first, so that deleting locks only those rows. */
  private async purgeExpired(): Promise<void> {
    const expired = await Cart.findAll({
      attributes: ['id'],
      where: { expiresAt: { [Op.lte]: new Date() } },
      limit: PURGE_LIMIT,
    });
    if (expired.length > 0) await Cart.destroy({ where: { id: expired.map(({ id }) => id) } });
  }
}

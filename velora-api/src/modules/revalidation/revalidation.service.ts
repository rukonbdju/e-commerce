import { Inject, Injectable, Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { Category, Product } from '../../database/models';

export const TAG_SENDER = 'TAG_SENDER';

/** Tells velora-web to drop what it cached under these tags; tests replace it. */
export type TagSender = (tags: string[]) => Promise<void>;

export const createTagSender =
  (config: ConfigService): TagSender =>
  async (tags) => {
    const response = await fetch(config.getOrThrow<string>('NEXT_REVALIDATE_URL'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Revalidate-Secret': config.get<string>('NEXT_REVALIDATE_SECRET') ?? '',
      },
      body: JSON.stringify({ tags }),
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) throw new Error(`velora-web answered ${response.status}`);
  };

/**
 * Keeps the storefront's cached pages up to date. Call it after the change is committed. It
 * never throws: if it fails, the pages still refresh by themselves within minutes.
 */
@Injectable()
export class RevalidationService {
  private readonly logger = new Logger(RevalidationService.name);

  constructor(@Inject(TAG_SENDER) private readonly sendTags: TagSender) {}

  /** Does not wait for the storefront. */
  clear(tags: string[]): void {
    this.sendTags(tags).catch((error: unknown) => this.warn(tags.join(', '), error));
  }

  /** After a change to a product, its variants or its images. */
  async clearProduct(id: number): Promise<void> {
    const product = await this.findProduct(id);
    if (!product) return;
    const { slug, category } = product;
    this.clear(['home', 'products', `product:${slug}`, `category:${category!.slug}`]);
  }

  /** After a variant sold out or came back in stock. */
  async clearProductStock(id: number): Promise<void> {
    const product = await this.findProduct(id);
    if (product) this.clear([`product:${product.slug}`]);
  }

  private async findProduct(id: number): Promise<Product | null> {
    try {
      return await Product.findByPk(id, {
        attributes: ['id', 'slug'],
        include: [{ model: Category, attributes: ['slug'] }],
        paranoid: false, // it may just have been deleted
      });
    } catch (error) {
      this.warn(`product ${id}`, error);
      return null;
    }
  }

  private warn(what: string, error: unknown): void {
    const reason = error instanceof Error ? error.message : String(error);
    this.logger.warn(`Could not refresh the storefront (${what}): ${reason}`);
  }
}

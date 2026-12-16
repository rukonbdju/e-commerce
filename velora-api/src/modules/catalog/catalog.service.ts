import { Injectable } from '@nestjs/common';
import { InjectConnection } from '@nestjs/sequelize';
import { QueryTypes, type Includeable, type OrderItem } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { apiError } from '../../common/api-error';
import { Page, pageWindow } from '../../common/pagination';
import {
  AgeGroup,
  Category,
  Product,
  type Color,
  type ProductImage,
  type ProductVariant,
} from '../../database/models';
import {
  buildCategoryTree,
  categoryIds,
  categoryIdsUnder,
  type CategoryNode,
} from './category-tree';
import type { CatalogQueryDto, CatalogScopeDto } from './dto/catalog-query.dto';
import { productDetails, WITH_IMAGES, withVariants } from './product-includes';
import { toBooleanSearch } from './search-terms';

const EFFECTIVE_PRICE = 'COALESCE(v.sale_price, v.price)';
const RELEVANCE = 'MATCH(p.name, p.short_description) AGAINST (:search IN BOOLEAN MODE)';

const PUBLISHED = ["p.status = 'ACTIVE'", 'p.deleted_at IS NULL', 'v.is_active = 1'];

const RELATED_LIMIT = 8;

// One row per variant, so all filters have to hold for the same variant.
const FROM = 'FROM products p JOIN product_variants v ON v.product_id = p.id';

const BY_SORT_ORDER: OrderItem[] = [
  ['sortOrder', 'ASC'],
  ['name', 'ASC'],
];

type Values = Record<string, unknown>;

/** A product and its lowest price, or the lowest that matches the filters. */
interface PricedId {
  id: number;
  price: number;
}

interface Filter {
  where: string;
  values: Values;
}

interface Facet {
  table: string;
  /** The column that points at the table. */
  column: string;
  /** Extra columns to return, as SQL. */
  fields: string;
  orderBy: string;
}

const FACETS = {
  categories: {
    table: 'categories',
    column: 'p.category_id',
    fields: 'f.slug',
    orderBy: 'f.name',
  },
  sizes: {
    table: 'sizes',
    column: 'v.size_id',
    fields: 'f.size_group AS sizeGroup',
    orderBy: 'f.size_group, MAX(f.sort_order), f.name',
  },
  colors: {
    table: 'colors',
    column: 'v.color_id',
    fields: 'f.hex_code AS hexCode',
    orderBy: 'f.name',
  },
  brands: { table: 'brands', column: 'p.brand_id', fields: 'f.slug', orderBy: 'f.name' },
} satisfies Record<string, Facet>;

const withHyphens = (names: string[]) => names.map((name) => name.replace(/ /g, '-'));

const summary = ({ id, name, slug }: { id: number; name: string; slug: string }) => ({
  id,
  name,
  slug,
});

const colorView = ({ id, name, hexCode }: Color) => ({ id, name, hexCode });

const imageView = ({ id, url, altText, colorId, isPrimary }: ProductImage) => ({
  id,
  url,
  altText,
  colorId,
  isPrimary,
});

const priceView = ({ price, salePrice, effectivePrice }: ProductVariant) => ({
  price,
  salePrice,
  effectivePrice,
});

const inStock = ({ stockQuantity }: ProductVariant) => stockQuantity > 0;

/** The storefront's view: published products and active variants only. */
@Injectable()
export class CatalogService {
  constructor(@InjectConnection() private readonly sequelize: Sequelize) {}

  async categories() {
    const [categories, ageGroups] = await Promise.all([
      this.categoryTree(),
      AgeGroup.findAll({
        attributes: ['id', 'name', 'slug', 'ageRangeLabel'],
        where: { isActive: true },
        order: BY_SORT_ORDER,
      }),
    ]);
    return { categories, ageGroups };
  }

  /** Every public page whose address depends on data. */
  async sitemap() {
    const attributes = ['slug', 'updatedAt'];
    const [categories, ageGroups, products] = await Promise.all([
      this.activeCategories(),
      AgeGroup.findAll({ attributes, where: { isActive: true }, order: BY_SORT_ORDER }),
      Product.findAll({ attributes, where: { status: 'ACTIVE' }, order: ['id'] }),
    ]);
    // The tree leaves out categories inside a hidden one.
    const visible = new Set(categoryIds(buildCategoryTree(categories)));
    const page = ({ slug, updatedAt }: { slug: string; updatedAt: Date }) => ({ slug, updatedAt });
    return {
      categories: categories.filter(({ id }) => visible.has(id)).map(page),
      ageGroups: ageGroups.map(page),
      products: products.map(page),
    };
  }

  async list(query: CatalogQueryDto) {
    const { where, values } = await this.filter(query);
    const [rows, [count]] = await Promise.all([
      this.select<PricedId>(
        `SELECT p.id, MIN(${EFFECTIVE_PRICE}) AS price ${FROM} WHERE ${where}
         GROUP BY p.id ORDER BY ${this.orderBy(query, 'search' in values)}, p.id DESC
         LIMIT :limit OFFSET :offset`,
        { ...values, ...pageWindow(query) },
      ),
      this.select<{ total: number }>(
        `SELECT COUNT(DISTINCT p.id) AS total ${FROM} WHERE ${where}`,
        values,
      ),
    ]);
    return new Page(await this.cards(rows), count?.total ?? 0, query);
  }

  /** Cards of these products in this order, without the ones that are not for sale. */
  async cardsOf(productIds: number[]) {
    if (productIds.length === 0) return [];
    const rows = await this.select<PricedId>(
      `SELECT p.id, MIN(${EFFECTIVE_PRICE}) AS price ${FROM}
       WHERE ${PUBLISHED.join(' AND ')} AND p.id IN (:productIds)
       GROUP BY p.id ORDER BY FIELD(p.id, :productIds)`,
      { productIds },
    );
    return this.cards(rows);
  }

  /** Others of the same category or age group: best match first, then newest. */
  async related(slug: string) {
    const product = await this.findActive(slug);
    // Either side can be NULL, which would spoil the sum below.
    const sameAge = 'COALESCE(p.age_group_id = :ageGroupId, 0)';
    const rows = await this.select<PricedId>(
      `SELECT p.id, MIN(${EFFECTIVE_PRICE}) AS price ${FROM}
       WHERE ${PUBLISHED.join(' AND ')} AND p.id <> :id
         AND (p.category_id = :categoryId OR ${sameAge})
       GROUP BY p.id
       ORDER BY (p.category_id = :categoryId) + ${sameAge} DESC,
         p.category_id = :categoryId DESC, MAX(p.created_at) DESC, p.id DESC
       LIMIT :limit`,
      {
        id: product.id,
        categoryId: product.categoryId,
        ageGroupId: product.ageGroupId,
        limit: RELATED_LIMIT,
      },
    );
    return this.cards(rows);
  }

  async filters(scope: CatalogScopeDto) {
    const filter = await this.filter(scope);
    const [categories, sizes, colors, brands, [price]] = await Promise.all([
      this.facet(FACETS.categories, filter),
      this.facet(FACETS.sizes, filter),
      this.facet(FACETS.colors, filter),
      this.facet(FACETS.brands, filter),
      this.select<{ min: number | null; max: number | null }>(
        `SELECT MIN(${EFFECTIVE_PRICE}) AS min, MAX(${EFFECTIVE_PRICE}) AS max
         ${FROM} WHERE ${filter.where}`,
        filter.values,
      ),
    ]);
    return { categories, sizes, colors, brands, price };
  }

  async detail(slug: string) {
    const product = await this.findActive(slug, productDetails({ isActive: true }));
    const { brand, category, ageGroup, images, attributes, variants } = product;
    return {
      ...summary(product),
      brand: brand ? summary(brand) : null,
      category: summary(category!),
      ageGroup: ageGroup ? { ...summary(ageGroup), ageRangeLabel: ageGroup.ageRangeLabel } : null,
      gender: product.gender,
      productType: product.productType,
      shortDescription: product.shortDescription,
      description: product.description,
      sizeGuide: product.sizeGuide,
      basePrice: product.basePrice,
      averageRating: product.averageRating,
      reviewCount: product.reviewCount,
      metaTitle: product.metaTitle,
      metaDescription: product.metaDescription,
      updatedAt: product.updatedAt,
      images: images!.map(imageView),
      attributes: attributes!.map(({ key, value }) => ({ key, value })),
      variants: variants!.map((variant) => ({
        id: variant.id,
        sku: variant.sku,
        size: {
          id: variant.sizeId,
          name: variant.size!.name,
          sizeGroup: variant.size!.sizeGroup,
          sortOrder: variant.size!.sortOrder,
        },
        color: colorView(variant.color!),
        ...priceView(variant),
        stockQuantity: variant.stockQuantity,
        inStock: inStock(variant),
      })),
    };
  }

  private async findActive(slug: string, include?: Includeable[]): Promise<Product> {
    const product = await Product.findOne({ where: { slug, status: 'ACTIVE' }, include });
    if (!product) throw apiError(404, 'PRODUCT_NOT_FOUND', 'This product does not exist.');
    return product;
  }

  private async cards(rows: PricedId[]) {
    const products = await Product.findAll({
      where: { id: rows.map(({ id }) => id) },
      include: [Category, WITH_IMAGES, withVariants({ isActive: true })],
    });
    const byId = new Map(products.map((product) => [product.id, product]));
    return rows.flatMap(({ id, price }) => {
      const product = byId.get(id);
      return product ? (this.card(product, price) ?? []) : [];
    });
  }

  /** Shows the price that matched the filters, so cards agree with the price sort. */
  private card(product: Product, matchedPrice: number) {
    const variants = product.variants ?? [];
    const shown =
      variants.find((variant) => variant.effectivePrice === matchedPrice) ?? variants[0];
    if (!shown) return null; // deactivated since the query that found it
    const [image, hoverImage] = product.images ?? [];
    const colors = new Map(variants.map(({ colorId, color }) => [colorId, colorView(color!)]));
    return {
      ...summary(product),
      category: summary(product.category!),
      image: image ? imageView(image) : null,
      hoverImage: hoverImage ? imageView(hoverImage) : null,
      ...priceView(shown),
      colors: [...colors.values()],
      inStock: variants.some(inStock),
      averageRating: product.averageRating,
      reviewCount: product.reviewCount,
    };
  }

  /** The active rows of a table that products in this filter use, with product counts. */
  private facet({ table, column, fields, orderBy }: Facet, { where, values }: Filter) {
    return this.select<{ id: number; name: string; count: number }>(
      `SELECT f.id, f.name, ${fields}, COUNT(DISTINCT p.id) AS count
       ${FROM} JOIN ${table} f ON f.id = ${column}
       WHERE ${where} AND f.is_active = 1
       GROUP BY f.id ORDER BY ${orderBy}`,
      values,
    );
  }

  private orderBy({ sort }: CatalogQueryDto, hasSearch: boolean): string {
    if (sort === 'price_asc') return `MIN(${EFFECTIVE_PRICE})`;
    if (sort === 'price_desc') return `MIN(${EFFECTIVE_PRICE}) DESC`;
    const newest = 'MAX(p.created_at) DESC';
    return !sort && hasSearch ? `MAX(${RELEVANCE}) DESC, ${newest}` : newest;
  }

  /** User input only ever goes into `values`, never into the SQL text. */
  private async filter(query: CatalogScopeDto & Partial<CatalogQueryDto>): Promise<Filter> {
    const conditions = [...PUBLISHED];
    const values: Values = {};
    const add = (condition: string, name: string, value: unknown) => {
      conditions.push(condition);
      values[name] = value;
    };

    if (query.q) {
      const search = toBooleanSearch(query.q);
      if (search) add(RELEVANCE, 'search', search);
      else add('LOCATE(:text, p.name) > 0', 'text', query.q);
    }
    if (query.category) {
      const ids = categoryIdsUnder(await this.categoryTree(), query.category);
      add('p.category_id IN (:categoryIds)', 'categoryIds', ids.length > 0 ? ids : [0]);
    }
    if (query.ageGroup) {
      const ids = 'SELECT id FROM age_groups WHERE slug IN (:ageGroups)';
      add(`p.age_group_id IN (${ids})`, 'ageGroups', query.ageGroup);
    }
    if (query.gender) add('p.gender IN (:genders)', 'genders', query.gender);
    if (query.brand) {
      add('p.brand_id IN (SELECT id FROM brands WHERE slug IN (:brands))', 'brands', query.brand);
    }
    if (query.onSale) conditions.push('v.sale_price IS NOT NULL');
    if (query.featured) conditions.push('p.is_featured = 1');
    if (query.size) {
      const ids = "SELECT id FROM sizes WHERE REPLACE(name, ' ', '-') IN (:sizes)";
      add(`v.size_id IN (${ids})`, 'sizes', withHyphens(query.size));
    }
    if (query.color) {
      const ids = "SELECT id FROM colors WHERE REPLACE(name, ' ', '-') IN (:colors)";
      add(`v.color_id IN (${ids})`, 'colors', withHyphens(query.color));
    }
    if (query.minPrice !== undefined) {
      add(`${EFFECTIVE_PRICE} >= :minPrice`, 'minPrice', query.minPrice);
    }
    if (query.maxPrice !== undefined) {
      add(`${EFFECTIVE_PRICE} <= :maxPrice`, 'maxPrice', query.maxPrice);
    }
    if (query.inStock) conditions.push('v.stock_quantity > 0');
    return { where: conditions.join(' AND '), values };
  }

  private async categoryTree(): Promise<CategoryNode[]> {
    return buildCategoryTree(await this.activeCategories());
  }

  private activeCategories(): Promise<Category[]> {
    return Category.findAll({ where: { isActive: true }, order: BY_SORT_ORDER });
  }

  private select<T extends object>(sql: string, replacements: Values): Promise<T[]> {
    return this.sequelize.query<T>(sql, { type: QueryTypes.SELECT, replacements });
  }
}

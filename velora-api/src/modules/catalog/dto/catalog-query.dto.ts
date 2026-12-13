import { Type } from 'class-transformer';
import { IsIn, IsInt, Max, Min } from 'class-validator';
import {
  IsText,
  MayOmit,
  QueryBoolean,
  QueryList,
  QueryMoney,
} from '../../../common/dto/field-decorators';
import { GENDERS, type Gender } from '../../../database/models/product.model';

/** What the shopper is looking at, before choosing sizes, colors and prices. */
export class CatalogScopeDto {
  @MayOmit()
  @IsText(100)
  q?: string;

  /** A category slug; includes its subcategories. */
  @MayOmit()
  @IsText(120)
  category?: string;

  @MayOmit()
  @QueryList()
  ageGroup?: string[];

  @MayOmit()
  @QueryList()
  @IsIn(GENDERS, { each: true })
  gender?: Gender[];

  @MayOmit()
  @QueryList()
  brand?: string[];

  /** Only variants with a sale price. */
  @MayOmit()
  @QueryBoolean()
  onSale?: boolean;

  @MayOmit()
  @QueryBoolean()
  featured?: boolean;
}

export const SORTS = ['newest', 'price_asc', 'price_desc'] as const;

export class CatalogQueryDto extends CatalogScopeDto {
  /** Size names; a hyphen also stands for a space, as in EU-30. */
  @MayOmit()
  @QueryList()
  size?: string[];

  @MayOmit()
  @QueryList()
  color?: string[];

  @MayOmit()
  @QueryMoney()
  minPrice?: number;

  @MayOmit()
  @QueryMoney()
  maxPrice?: number;

  @MayOmit()
  @QueryBoolean()
  inStock?: boolean;

  /** Defaults to the best match for a search, otherwise to the newest. */
  @MayOmit()
  @IsIn(SORTS)
  sort?: (typeof SORTS)[number];

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100_000)
  page: number = 1;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(24)
  limit: number = 24;
}

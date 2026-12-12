import type { IncludeOptions, Includeable } from 'sequelize';
import {
  AgeGroup,
  Brand,
  Category,
  Color,
  ProductAttribute,
  ProductImage,
  ProductVariant,
  Size,
} from '../../database/models';

// `separate` runs one query per list instead of multiplying the rows of all three.
export const WITH_IMAGES: IncludeOptions = {
  model: ProductImage,
  separate: true,
  order: [
    ['isPrimary', 'DESC'],
    ['sortOrder', 'ASC'],
    ['id', 'ASC'],
  ],
};

export const withVariants = (where: { isActive?: boolean } = {}): IncludeOptions => ({
  model: ProductVariant,
  separate: true,
  where,
  include: [Size, Color],
  order: [
    ['color', 'name', 'ASC'],
    ['size', 'sortOrder', 'ASC'],
    ['id', 'ASC'],
  ],
});

/** Everything about a product. */
export const productDetails = (variants?: { isActive: boolean }): Includeable[] => [
  Brand,
  Category,
  AgeGroup,
  { model: ProductAttribute, separate: true, order: ['id'] },
  WITH_IMAGES,
  withVariants(variants),
];

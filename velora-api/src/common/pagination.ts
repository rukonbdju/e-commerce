import { Type } from 'class-transformer';
import { IsInt, Max, Min } from 'class-validator';

export class PageQueryDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100_000)
  page: number = 1;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 20;
}

export const pageWindow = ({ page, limit }: PageQueryDto) => ({
  limit,
  offset: (page - 1) * limit,
});

/** Return this from a handler to send `items` as data, with pagination in `meta`. */
export class Page<T> {
  readonly meta: { page: number; limit: number; total: number; totalPages: number };

  constructor(
    readonly items: T[],
    total: number,
    { page, limit }: PageQueryDto,
  ) {
    this.meta = { page, limit, total, totalPages: Math.ceil(total / limit) };
  }
}

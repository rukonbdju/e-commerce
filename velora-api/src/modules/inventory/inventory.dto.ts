import { IsIn, IsInt, IsOptional, Max, Min, NotEquals } from 'class-validator';
import {
  IsId,
  IsText,
  MayOmit,
  QueryBoolean,
  QueryDay,
  QueryId,
} from '../../common/dto/field-decorators';
import { PageQueryDto } from '../../common/pagination';
import {
  MANUAL_MOVEMENTS,
  MOVEMENT_TYPES,
  type ManualMovement,
  type MovementType,
} from '../../database/models/inventory-movement.model';

export const MAX_STOCK_CHANGE = 1_000_000;

export class AdjustStockDto {
  @IsId()
  variantId!: number;

  @IsInt()
  @NotEquals(0)
  @Min(-MAX_STOCK_CHANGE)
  @Max(MAX_STOCK_CHANGE)
  changeAmount!: number;

  @IsIn(MANUAL_MOVEMENTS)
  reason!: ManualMovement;

  @IsOptional()
  @IsText(255)
  note?: string | null;
}

export class InventoryQueryDto extends PageQueryDto {
  /** Part of a SKU or product name. */
  @MayOmit()
  @IsText(100)
  q?: string;

  @MayOmit()
  @QueryBoolean()
  lowStockOnly?: boolean;
}

export class MovementQueryDto extends PageQueryDto {
  @MayOmit()
  @QueryId()
  variantId?: number;

  @MayOmit()
  @IsIn(MOVEMENT_TYPES)
  type?: MovementType;

  @MayOmit()
  @QueryDay()
  from?: string;

  @MayOmit()
  @QueryDay()
  to?: string;
}

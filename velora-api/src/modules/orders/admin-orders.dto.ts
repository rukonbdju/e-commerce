import { ArrayNotEmpty, IsBoolean, IsIn, MaxDate } from 'class-validator';
import {
  IsInstant,
  IsMoney,
  IsText,
  MayOmit,
  QueryBoolean,
  QueryDay,
  QueryList,
} from '../../common/dto/field-decorators';
import { PageQueryDto } from '../../common/pagination';
import { ORDER_STATUSES, type OrderStatus } from '../../database/models/order.model';

export class OrderQueryDto extends PageQueryDto {
  /** One status, or several separated by commas. */
  @MayOmit()
  @QueryList()
  @ArrayNotEmpty()
  @IsIn(ORDER_STATUSES, { each: true })
  status?: OrderStatus[];

  /** Part of an order number or phone. */
  @MayOmit()
  @IsText(100)
  q?: string;

  @MayOmit()
  @QueryDay()
  from?: string;

  @MayOmit()
  @QueryDay()
  to?: string;

  @MayOmit()
  @QueryBoolean()
  cashCollected?: boolean;
}

export class UpdateOrderStatusDto {
  @IsIn(ORDER_STATUSES)
  status!: OrderStatus;

  /** Internal: never shown to the customer. */
  @MayOmit()
  @IsText(255)
  note?: string;

  @MayOmit()
  @IsText(80)
  courierName?: string;

  @MayOmit()
  @IsText(100)
  trackingCode?: string;
}

export class CashCollectionDto {
  /** False undoes a mistake and clears the amount and time. */
  @IsBoolean()
  isCashCollected!: boolean;

  /** The total to pay when left out. */
  @MayOmit()
  @IsMoney()
  cashCollectedAmount?: number;

  /** Now when left out. */
  @MayOmit()
  @IsInstant()
  @MaxDate(() => new Date(), { message: 'cashCollectedAt must not be in the future' })
  cashCollectedAt?: Date;
}

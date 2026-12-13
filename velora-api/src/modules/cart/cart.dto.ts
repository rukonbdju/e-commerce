import { Allow } from 'class-validator';
import { IsId } from '../../common/dto/field-decorators';

export class UpdateCartItemDto {
  /** Checked by CartService, which answers INVALID_QUANTITY. */
  @Allow()
  quantity!: unknown;
}

export class AddCartItemDto extends UpdateCartItemDto {
  @IsId()
  variantId!: number;
}

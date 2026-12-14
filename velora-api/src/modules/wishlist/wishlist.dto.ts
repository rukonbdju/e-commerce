import { IsId } from '../../common/dto/field-decorators';

export class AddToWishlistDto {
  @IsId()
  productId!: number;
}

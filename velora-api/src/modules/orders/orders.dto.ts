import { Equals } from 'class-validator';
import { IsBdPhone, IsPlainText, IsText, MayOmit, withCode } from '../../common/dto/field-decorators';
import { IsAccountEmail } from '../auth/dto/field-decorators';

export class PreviewOrderDto {
  @IsText(60)
  division!: string;

  @IsText(60)
  district!: string;

  @IsText(100)
  area!: string;

  @MayOmit()
  @IsText(40)
  couponCode?: string;
}

export class TrackOrderDto {
  @IsText(32)
  orderNumber!: string;

  @IsBdPhone(withCode('INVALID_BD_PHONE'))
  phone!: string;
}

export class PlaceOrderDto extends PreviewOrderDto {
  @IsText(120)
  recipientName!: string;

  @IsBdPhone(withCode('INVALID_BD_PHONE'))
  phone!: string;

  @MayOmit()
  @IsAccountEmail()
  email?: string;

  @IsText(500)
  streetAddress!: string;

  @MayOmit()
  @IsText(20)
  postalCode?: string;

  @MayOmit()
  @IsPlainText(500)
  customerNote?: string;

  /** Cash on delivery is the only way to pay. */
  @MayOmit()
  @Equals('COD', {
    ...withCode('INVALID_PAYMENT_METHOD'),
    message: 'Only cash on delivery (COD) is accepted',
  })
  paymentMethod?: 'COD';
}

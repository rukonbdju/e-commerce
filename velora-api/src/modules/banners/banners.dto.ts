import { PartialType } from '@nestjs/mapped-types';
import { Matches } from 'class-validator';
import { IsText } from '../../common/dto/field-decorators';
import { SortableDto } from '../catalog/dto/taxonomy.dto';

export class CreateBannerDto extends SortableDto {
  @IsText(160)
  name!: string;

  // Browsers read both // and \ as the start of another site's address.
  @IsText(500)
  @Matches(/^(?!.*\/\/)\/[^\s\\]*$/, {
    message: 'link must be a page of this shop, such as /categories/shoes',
  })
  link!: string;
}

export class UpdateBannerDto extends PartialType(CreateBannerDto, { skipNullProperties: false }) {}

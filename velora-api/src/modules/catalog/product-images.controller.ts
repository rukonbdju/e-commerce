import {
  Body,
  Controller,
  Delete,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { AdminOnly } from '../../common/decorators/admin-only.decorator';
import { ImagesInterceptor } from '../media/images-interceptor';
import { ClearsProduct } from '../revalidation/clears-storefront';
import { UpdateProductImageDto } from './dto/product.dto';
import { ProductImagesService } from './product-images.service';

@Controller('admin/products/:id/images')
@AdminOnly()
@ClearsProduct()
export class ProductImagesController {
  constructor(private readonly images: ProductImagesService) {}

  @Post()
  @UseInterceptors(ImagesInterceptor('images', 8))
  upload(
    @Param('id', ParseIntPipe) id: number,
    @UploadedFiles() files: Express.Multer.File[] | undefined,
  ) {
    return this.images.upload(id, files ?? []);
  }

  @Patch(':imageId')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Param('imageId', ParseIntPipe) imageId: number,
    @Body() dto: UpdateProductImageDto,
  ) {
    return this.images.update(id, imageId, dto);
  }

  @Delete(':imageId')
  remove(@Param('id', ParseIntPipe) id: number, @Param('imageId', ParseIntPipe) imageId: number) {
    return this.images.remove(id, imageId);
  }
}

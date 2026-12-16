import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { Op, type OrderItem } from 'sequelize';
import { AdminOnly } from '../../common/decorators/admin-only.decorator';
import { definedOnly, findOrFail } from '../../database/model-helpers';
import { Banner } from '../../database/models';
import { ImagesInterceptor } from '../media/images-interceptor';
import { RecordImagesService, type ImageColumns } from '../media/record-images.service';
import { ClearsStorefront } from '../revalidation/clears-storefront';
import { CreateBannerDto, UpdateBannerDto } from './banners.dto';

const IN_ORDER: OrderItem[] = [
  ['sortOrder', 'ASC'],
  ['id', 'ASC'],
];

const IMAGE: ImageColumns<Banner> = { url: 'imageUrl', fileId: 'imagekitFileId' };
const MOBILE_IMAGE: ImageColumns<Banner> = {
  url: 'mobileImageUrl',
  fileId: 'mobileImagekitFileId',
};

@Controller('banners')
export class BannersController {
  @Get()
  list() {
    return Banner.findAll({
      attributes: ['id', 'name', 'link', 'imageUrl', 'mobileImageUrl'],
      where: { isActive: true, imageUrl: { [Op.ne]: null } },
      order: IN_ORDER,
    });
  }
}

@Controller('admin/banners')
@AdminOnly()
@ClearsStorefront('home')
export class AdminBannersController {
  constructor(private readonly images: RecordImagesService) {}

  @Get()
  list() {
    return Banner.findAll({ order: IN_ORDER });
  }

  @Post()
  async create(@Body() dto: CreateBannerDto) {
    // Read back, so that the empty image columns are part of the answer.
    return (await Banner.create({ ...dto })).reload();
  }

  @Patch(':id')
  async update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateBannerDto) {
    return (await findOrFail(Banner, id)).update(definedOnly(dto));
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.images.removeRecord(Banner, id, [IMAGE, MOBILE_IMAGE]);
  }

  @Post(':id/image')
  @UseInterceptors(ImagesInterceptor('image', 1))
  uploadImage(
    @Param('id', ParseIntPipe) id: number,
    @UploadedFiles() files: Express.Multer.File[] | undefined,
  ) {
    return this.upload(id, IMAGE, 'banner', files);
  }

  @Delete(':id/image')
  removeImage(@Param('id', ParseIntPipe) id: number) {
    return this.images.remove(Banner, id, IMAGE);
  }

  @Post(':id/mobile-image')
  @UseInterceptors(ImagesInterceptor('image', 1))
  uploadMobileImage(
    @Param('id', ParseIntPipe) id: number,
    @UploadedFiles() files: Express.Multer.File[] | undefined,
  ) {
    return this.upload(id, MOBILE_IMAGE, 'banner-mobile', files);
  }

  @Delete(':id/mobile-image')
  removeMobileImage(@Param('id', ParseIntPipe) id: number) {
    return this.images.remove(Banner, id, MOBILE_IMAGE);
  }

  private upload(
    id: number,
    columns: ImageColumns<Banner>,
    name: string,
    files: Express.Multer.File[] = [],
  ) {
    return this.images.upload(Banner, id, columns, files, () => ({
      folder: `/velora/banners/${id}`,
      name,
    }));
  }
}

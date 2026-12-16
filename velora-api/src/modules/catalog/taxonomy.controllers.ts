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
import type { Model, ModelStatic, OrderItem } from 'sequelize';
import { apiError } from '../../common/api-error';
import { AdminOnly } from '../../common/decorators/admin-only.decorator';
import { slugFor } from '../../common/utils/slug.util';
import { definedOnly, findOrFail } from '../../database/model-helpers';
import { AgeGroup, Brand, Category, Color, Size } from '../../database/models';
import { ImagesInterceptor } from '../media/images-interceptor';
import { RecordImagesService, type ImageColumns } from '../media/record-images.service';
import { ClearsStorefront } from '../revalidation/clears-storefront';
import {
  CreateAgeGroupDto,
  CreateBrandDto,
  CreateCategoryDto,
  CreateColorDto,
  CreateSizeDto,
  UpdateAgeGroupDto,
  UpdateBrandDto,
  UpdateCategoryDto,
  UpdateColorDto,
  UpdateSizeDto,
} from './dto/taxonomy.dto';

const BY_SORT_ORDER: OrderItem[] = [
  ['sortOrder', 'ASC'],
  ['name', 'ASC'],
];

async function updateRow<M extends Model>(
  model: ModelStatic<M>,
  id: number,
  dto: object,
): Promise<M> {
  const row = await findOrFail(model, id);
  return row.update(definedOnly(dto));
}

/** The database refuses when other rows use this one, which becomes RECORD_IN_USE. */
async function removeRow<M extends Model>(model: ModelStatic<M>, id: number): Promise<void> {
  await (await findOrFail(model, id)).destroy();
}

const CATEGORY_IMAGE: ImageColumns<Category> = { url: 'imageUrl', fileId: 'imagekitFileId' };

@Controller('admin/categories')
@AdminOnly()
@ClearsStorefront('categories', 'products')
export class AdminCategoriesController {
  constructor(private readonly images: RecordImagesService) {}

  @Get()
  list() {
    return Category.findAll({ order: BY_SORT_ORDER });
  }

  @Get(':id')
  get(@Param('id', ParseIntPipe) id: number) {
    return findOrFail(Category, id);
  }

  @Post()
  create(@Body() dto: CreateCategoryDto) {
    return Category.create({ ...dto, slug: slugFor(dto) });
  }

  @Patch(':id')
  async update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateCategoryDto) {
    if (dto.parentId) await this.assertNoCycle(id, dto.parentId);
    return updateRow(Category, id, dto);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.images.removeRecord(Category, id, [CATEGORY_IMAGE]);
  }

  @Post(':id/image')
  @UseInterceptors(ImagesInterceptor('image', 1))
  uploadImage(
    @Param('id', ParseIntPipe) id: number,
    @UploadedFiles() files: Express.Multer.File[] | undefined,
  ) {
    return this.images.upload(Category, id, CATEGORY_IMAGE, files ?? [], ({ slug }) => ({
      folder: `/velora/categories/${id}`,
      name: slug,
    }));
  }

  @Delete(':id/image')
  removeImage(@Param('id', ParseIntPipe) id: number) {
    return this.images.remove(Category, id, CATEGORY_IMAGE);
  }

  private async assertNoCycle(id: number, parentId: number): Promise<void> {
    const categories = await Category.findAll({ attributes: ['id', 'parentId'] });
    const parents = new Map(categories.map((category) => [category.id, category.parentId]));
    for (let next: number | null | undefined = parentId; next; next = parents.get(next)) {
      if (next === id) {
        throw apiError(400, 'CATEGORY_CYCLE', 'A category cannot be inside itself.');
      }
    }
  }
}

@Controller('admin/attributes/age-groups')
@AdminOnly()
@ClearsStorefront('categories', 'products')
export class AgeGroupsController {
  @Get()
  list() {
    return AgeGroup.findAll({ order: BY_SORT_ORDER });
  }

  @Post()
  create(@Body() dto: CreateAgeGroupDto) {
    return AgeGroup.create({ ...dto, slug: slugFor(dto) });
  }

  @Patch(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateAgeGroupDto) {
    return updateRow(AgeGroup, id, dto);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return removeRow(AgeGroup, id);
  }
}

@Controller('admin/attributes/sizes')
@AdminOnly()
@ClearsStorefront('categories', 'products')
export class SizesController {
  @Get()
  list() {
    return Size.findAll({ order: [['sizeGroup', 'ASC'], ...BY_SORT_ORDER] });
  }

  @Post()
  create(@Body() dto: CreateSizeDto) {
    return Size.create({ ...dto });
  }

  @Patch(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateSizeDto) {
    return updateRow(Size, id, dto);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return removeRow(Size, id);
  }
}

@Controller('admin/attributes/colors')
@AdminOnly()
@ClearsStorefront('categories', 'products')
export class ColorsController {
  @Get()
  list() {
    return Color.findAll({ order: ['name'] });
  }

  @Post()
  create(@Body() dto: CreateColorDto) {
    return Color.create({ ...dto });
  }

  @Patch(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateColorDto) {
    return updateRow(Color, id, dto);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return removeRow(Color, id);
  }
}

@Controller('admin/attributes/brands')
@AdminOnly()
@ClearsStorefront('categories', 'products')
export class BrandsController {
  @Get()
  list() {
    return Brand.findAll({ order: ['name'] });
  }

  @Post()
  create(@Body() dto: CreateBrandDto) {
    return Brand.create({ ...dto, slug: slugFor(dto) });
  }

  @Patch(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateBrandDto) {
    return updateRow(Brand, id, dto);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return removeRow(Brand, id);
  }
}

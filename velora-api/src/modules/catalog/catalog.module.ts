import { Module } from '@nestjs/common';
import { InventoryModule } from '../inventory/inventory.module';
import { MediaModule } from '../media/media.module';
import { RevalidationModule } from '../revalidation/revalidation.module';
import { CatalogController } from './catalog.controller';
import { CatalogService } from './catalog.service';
import { CategoryImagesService } from './category-images.service';
import { ProductImagesController } from './product-images.controller';
import { ProductImagesService } from './product-images.service';
import { AdminProductsController } from './products.controller';
import { ProductsService } from './products.service';
import {
  AdminCategoriesController,
  AgeGroupsController,
  BrandsController,
  ColorsController,
  SizesController,
} from './taxonomy.controllers';

@Module({
  imports: [InventoryModule, MediaModule, RevalidationModule],
  controllers: [
    CatalogController,
    AdminCategoriesController,
    AgeGroupsController,
    SizesController,
    ColorsController,
    BrandsController,
    AdminProductsController,
    ProductImagesController,
  ],
  providers: [CatalogService, CategoryImagesService, ProductsService, ProductImagesService],
  exports: [CatalogService],
})
export class CatalogModule {}

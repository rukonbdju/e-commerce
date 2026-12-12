import { Module } from '@nestjs/common';
import { InventoryModule } from '../inventory/inventory.module';
import { CatalogController } from './catalog.controller';
import { CatalogService } from './catalog.service';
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
  imports: [InventoryModule],
  controllers: [
    CatalogController,
    AdminCategoriesController,
    AgeGroupsController,
    SizesController,
    ColorsController,
    BrandsController,
    AdminProductsController,
  ],
  providers: [CatalogService, ProductsService],
})
export class CatalogModule {}

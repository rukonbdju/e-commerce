import { Controller, Get, Param, Query } from '@nestjs/common';
import { CatalogService } from './catalog.service';
import { CatalogQueryDto, CatalogScopeDto } from './dto/catalog-query.dto';

@Controller()
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Get('categories')
  categories() {
    return this.catalog.categories();
  }

  @Get('seo/sitemap-data')
  sitemap() {
    return this.catalog.sitemap();
  }

  @Get('products')
  list(@Query() query: CatalogQueryDto) {
    return this.catalog.list(query);
  }

  @Get('products/filters')
  filters(@Query() scope: CatalogScopeDto) {
    return this.catalog.filters(scope);
  }

  @Get('products/:slug')
  detail(@Param('slug') slug: string) {
    return this.catalog.detail(slug);
  }

  @Get('products/:slug/related')
  related(@Param('slug') slug: string) {
    return this.catalog.related(slug);
  }
}

import { Controller, Get, Param, ParseIntPipe, Query } from '@nestjs/common';
import { AdminOnly } from '../../common/decorators/admin-only.decorator';
import { CustomerQueryDto } from './customers.dto';
import { CustomersService } from './customers.service';

@Controller('admin/customers')
@AdminOnly()
export class CustomersController {
  constructor(private readonly customers: CustomersService) {}

  @Get()
  list(@Query() query: CustomerQueryDto) {
    return this.customers.list(query);
  }

  @Get(':id')
  get(@Param('id', ParseIntPipe) id: number) {
    return this.customers.get(id);
  }
}

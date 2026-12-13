import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post } from '@nestjs/common';
import { AdminOnly } from '../../common/decorators/admin-only.decorator';
import { CurrentActor, type Actor } from '../audit/audit';
import { CreateDeliveryZoneDto, UpdateDeliveryZoneDto } from './delivery.dto';
import { DeliveryService } from './delivery.service';

@Controller('delivery-zones')
export class DeliveryController {
  constructor(private readonly delivery: DeliveryService) {}

  @Get()
  getPublic() {
    return this.delivery.getPublic();
  }
}

@Controller('admin/delivery-zones')
@AdminOnly()
export class AdminDeliveryController {
  constructor(private readonly delivery: DeliveryService) {}

  @Get()
  list() {
    return this.delivery.list();
  }

  @Get(':id')
  get(@Param('id', ParseIntPipe) id: number) {
    return this.delivery.get(id);
  }

  @Post()
  create(@Body() dto: CreateDeliveryZoneDto, @CurrentActor() actor: Actor) {
    return this.delivery.create(dto, actor);
  }

  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateDeliveryZoneDto,
    @CurrentActor() actor: Actor,
  ) {
    return this.delivery.update(id, dto, actor);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number, @CurrentActor() actor: Actor) {
    return this.delivery.remove(id, actor);
  }
}

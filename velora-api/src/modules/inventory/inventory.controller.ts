import { Body, Controller, Get, HttpCode, Post, Query } from '@nestjs/common';
import { AdminOnly } from '../../common/decorators/admin-only.decorator';
import { CurrentActor, type Actor } from '../audit/audit';
import { AdjustStockDto, InventoryQueryDto, MovementQueryDto } from './inventory.dto';
import { InventoryService } from './inventory.service';

@Controller('admin/inventory')
@AdminOnly()
export class InventoryController {
  constructor(private readonly inventory: InventoryService) {}

  @Get()
  list(@Query() query: InventoryQueryDto) {
    return this.inventory.list(query);
  }

  @Post('adjust')
  @HttpCode(200)
  adjust(@Body() dto: AdjustStockDto, @CurrentActor() actor: Actor) {
    return this.inventory.adjust(dto, actor);
  }

  @Get('movements')
  movements(@Query() query: MovementQueryDto) {
    return this.inventory.movements(query);
  }
}

import { Body, Controller, Get, Param, ParseIntPipe, Patch, Query } from '@nestjs/common';
import { AdminOnly } from '../../common/decorators/admin-only.decorator';
import { CurrentActor, type Actor } from '../audit/audit';
import { CashCollectionDto, OrderQueryDto, UpdateOrderStatusDto } from './admin-orders.dto';
import { AdminOrdersService } from './admin-orders.service';
import { OrderStatusService } from './order-status.service';

@Controller('admin/orders')
@AdminOnly()
export class AdminOrdersController {
  constructor(
    private readonly orders: AdminOrdersService,
    private readonly status: OrderStatusService,
  ) {}

  @Get()
  list(@Query() query: OrderQueryDto) {
    return this.orders.list(query);
  }

  @Get(':id')
  get(@Param('id', ParseIntPipe) id: number) {
    return this.orders.get(id);
  }

  @Patch(':id/status')
  async updateStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateOrderStatusDto,
    @CurrentActor() actor: Actor,
  ) {
    const order = await this.status.update(id, dto, actor);
    const { orderNumber, status, courierName, trackingCode, stockRestored } = order;
    return { id, orderNumber, status, courierName, trackingCode, stockRestored };
  }

  @Patch(':id/cash-collection')
  async collectCash(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CashCollectionDto,
    @CurrentActor() actor: Actor,
  ) {
    const { orderNumber, isCashCollected, cashCollectedAmount, cashCollectedAt } =
      await this.status.collectCash(id, dto, actor);
    return { id, orderNumber, isCashCollected, cashCollectedAmount, cashCollectedAt };
  }
}

import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { isUUID } from 'class-validator';
import type { Response } from 'express';
import { apiError } from '../../common/api-error';
import { CurrentUser, type AuthUser } from '../../common/decorators/current-user.decorator';
import { LimitPer15Min } from '../../common/decorators/limit.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { OptionalJwtAuthGuard } from '../../common/guards/optional-jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { PageQueryDto } from '../../common/pagination';
import { CurrentCartOwner, type CartOwner } from '../cart/cart-owner';
import { CustomerOrdersService } from './customer-orders.service';
import { OrderStatusService } from './order-status.service';
import { PlaceOrderDto, PreviewOrderDto, TrackOrderDto } from './orders.dto';
import { OrdersService } from './orders.service';

function assertKey(key: string | undefined): asserts key is string {
  if (key && isUUID(key, '4')) return;
  throw apiError(
    400,
    'INVALID_IDEMPOTENCY_KEY',
    'The Idempotency-Key header must be a version 4 UUID.',
  );
}

@Controller('orders')
export class OrdersController {
  constructor(
    private readonly orders: OrdersService,
    private readonly customerOrders: CustomerOrdersService,
    private readonly status: OrderStatusService,
  ) {}

  /** Limited so that coupon codes can't be guessed. */
  @Post('preview')
  @HttpCode(200)
  @LimitPer15Min(60)
  @UseGuards(OptionalJwtAuthGuard)
  preview(@CurrentCartOwner() owner: CartOwner, @Body() dto: PreviewOrderDto) {
    return this.orders.preview(owner, dto);
  }

  /** Responds 201, or 200 with the earlier order when the key was used before. */
  @Post()
  @LimitPer15Min(5)
  @UseGuards(OptionalJwtAuthGuard)
  async place(
    @CurrentCartOwner() owner: CartOwner,
    @Headers('idempotency-key') key: string | undefined,
    @Body() dto: PlaceOrderDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    assertKey(key);
    const { order, created } = await this.orders.place(owner, key, dto);
    if (!created) res.status(200);
    return {
      id: order.id,
      orderNumber: order.orderNumber,
      status: order.status,
      paymentMethod: order.paymentMethod,
      subtotal: order.subtotal,
      discountAmount: order.discountAmount,
      deliveryCharge: order.deliveryCharge,
      totalPayable: order.totalPayable,
      createdAt: order.createdAt,
    };
  }

  /** Moves a guest's order into their account. Its key proves that they placed it. */
  @Post('claim')
  @HttpCode(200)
  @LimitPer15Min(20)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('CUSTOMER')
  async claim(@CurrentUser() { id }: AuthUser, @Headers('idempotency-key') key?: string) {
    assertKey(key);
    const { orderNumber } = await this.orders.claim(id, key);
    return { orderNumber };
  }

  /** Limited so that order numbers and phones can't be guessed. */
  @Post('track')
  @HttpCode(200)
  @LimitPer15Min(15)
  track(@Body() dto: TrackOrderDto) {
    return this.customerOrders.track(dto);
  }

  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('CUSTOMER')
  list(@CurrentUser() { id }: AuthUser, @Query() query: PageQueryDto) {
    return this.customerOrders.list(id, query);
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('CUSTOMER')
  get(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.customerOrders.get(id, user.id);
  }

  @Post(':id/cancel')
  @HttpCode(200)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('CUSTOMER')
  async cancel(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    const { orderNumber, status } = await this.status.cancelOwn(id, user.id);
    return { id, orderNumber, status };
  }
}

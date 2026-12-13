import { Body, Controller, Headers, HttpCode, Post, Res, UseGuards } from '@nestjs/common';
import { isUUID } from 'class-validator';
import type { Response } from 'express';
import { apiError } from '../../common/api-error';
import { LimitPer15Min } from '../../common/decorators/limit.decorator';
import { OptionalJwtAuthGuard } from '../../common/guards/optional-jwt-auth.guard';
import { CurrentCartOwner, type CartOwner } from '../cart/cart-owner';
import { PlaceOrderDto, PreviewOrderDto } from './orders.dto';
import { OrdersService } from './orders.service';

@Controller('orders')
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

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
    if (!key || !isUUID(key, '4')) {
      throw apiError(
        400,
        'INVALID_IDEMPOTENCY_KEY',
        'The Idempotency-Key header must be a version 4 UUID.',
      );
    }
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
}

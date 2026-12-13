import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AdminOnly } from '../../common/decorators/admin-only.decorator';
import { LimitPer15Min } from '../../common/decorators/limit.decorator';
import { OptionalJwtAuthGuard } from '../../common/guards/optional-jwt-auth.guard';
import { CurrentActor, type Actor } from '../audit/audit';
import { CurrentCartOwner, type CartOwner } from '../cart/cart-owner';
import { CreateCouponDto, UpdateCouponDto, ValidateCouponDto } from './coupons.dto';
import { CouponsService } from './coupons.service';

@Controller('coupons')
export class CouponsController {
  constructor(private readonly coupons: CouponsService) {}

  /** Limited so that codes can't be guessed. */
  @Post('validate')
  @HttpCode(200)
  @LimitPer15Min(30)
  @UseGuards(OptionalJwtAuthGuard)
  validate(@CurrentCartOwner() owner: CartOwner, @Body() { code }: ValidateCouponDto) {
    return this.coupons.validate(owner, code);
  }
}

@Controller('admin/coupons')
@AdminOnly()
export class AdminCouponsController {
  constructor(private readonly coupons: CouponsService) {}

  @Get()
  list() {
    return this.coupons.list();
  }

  @Get(':id')
  get(@Param('id', ParseIntPipe) id: number) {
    return this.coupons.get(id);
  }

  @Post()
  create(@Body() dto: CreateCouponDto, @CurrentActor() actor: Actor) {
    return this.coupons.create(dto, actor);
  }

  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCouponDto,
    @CurrentActor() actor: Actor,
  ) {
    return this.coupons.update(id, dto, actor);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number, @CurrentActor() actor: Actor) {
    return this.coupons.remove(id, actor);
  }
}

import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { OptionalJwtAuthGuard } from '../../common/guards/optional-jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CurrentCartOwner, type CartOwner } from './cart-owner';
import { AddCartItemDto, UpdateCartItemDto } from './cart.dto';
import { CartService, type CartView } from './cart.service';

@Controller('cart')
export class CartController {
  constructor(private readonly cart: CartService) {}

  @Get()
  @Header('Cache-Control', 'private, no-store')
  @UseGuards(OptionalJwtAuthGuard)
  get(@CurrentCartOwner() owner: CartOwner): Promise<CartView> {
    return this.cart.view(owner);
  }

  @Post('items')
  @UseGuards(OptionalJwtAuthGuard)
  add(@CurrentCartOwner() owner: CartOwner, @Body() dto: AddCartItemDto): Promise<CartView> {
    return this.cart.add(owner, dto);
  }

  @Patch('items/:itemId')
  @UseGuards(OptionalJwtAuthGuard)
  update(
    @CurrentCartOwner() owner: CartOwner,
    @Param('itemId', ParseIntPipe) itemId: number,
    @Body() dto: UpdateCartItemDto,
  ): Promise<CartView> {
    return this.cart.update(owner, itemId, dto);
  }

  @Delete('items/:itemId')
  @UseGuards(OptionalJwtAuthGuard)
  remove(
    @CurrentCartOwner() owner: CartOwner,
    @Param('itemId', ParseIntPipe) itemId: number,
  ): Promise<CartView> {
    return this.cart.remove(owner, itemId);
  }

  @Post('merge')
  @HttpCode(200)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('CUSTOMER')
  merge(@CurrentCartOwner() owner: CartOwner): Promise<CartView> {
    return this.cart.merge(owner);
  }
}

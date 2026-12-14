import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser, type AuthUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { AddToWishlistDto } from './wishlist.dto';
import { WishlistService } from './wishlist.service';

@Controller('wishlist')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('CUSTOMER')
export class WishlistController {
  constructor(private readonly wishlist: WishlistService) {}

  @Get()
  list(@CurrentUser() { id }: AuthUser) {
    return this.wishlist.list(id);
  }

  @Post()
  add(@CurrentUser() { id }: AuthUser, @Body() { productId }: AddToWishlistDto) {
    return this.wishlist.add(id, productId);
  }

  @Delete(':productId')
  remove(@CurrentUser() { id }: AuthUser, @Param('productId', ParseIntPipe) productId: number) {
    return this.wishlist.remove(id, productId);
  }
}

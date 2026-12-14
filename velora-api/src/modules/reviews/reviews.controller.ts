import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AdminOnly } from '../../common/decorators/admin-only.decorator';
import { CurrentUser, type AuthUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { PageQueryDto } from '../../common/pagination';
import { CurrentActor, type Actor } from '../audit/audit';
import { AdminReviewQueryDto, CreateReviewDto, ModerateReviewDto } from './reviews.dto';
import { ReviewsService } from './reviews.service';

@Controller('products/:id/reviews')
export class ReviewsController {
  constructor(private readonly reviews: ReviewsService) {}

  @Get()
  list(@Param('id', ParseIntPipe) productId: number, @Query() query: PageQueryDto) {
    return this.reviews.listApproved(productId, query);
  }

  /** The customer's own review, or whether they may write one. */
  @Get('mine')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('CUSTOMER')
  mine(@Param('id', ParseIntPipe) productId: number, @CurrentUser() user: AuthUser) {
    return this.reviews.mine(productId, user.id);
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('CUSTOMER')
  create(
    @Param('id', ParseIntPipe) productId: number,
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateReviewDto,
  ) {
    return this.reviews.create(productId, user.id, dto);
  }
}

@Controller('admin/reviews')
@AdminOnly()
export class AdminReviewsController {
  constructor(private readonly reviews: ReviewsService) {}

  @Get()
  list(@Query() query: AdminReviewQueryDto) {
    return this.reviews.listAll(query);
  }

  @Patch(':id')
  moderate(
    @Param('id', ParseIntPipe) id: number,
    @Body() { status }: ModerateReviewDto,
    @CurrentActor() actor: Actor,
  ) {
    return this.reviews.moderate(id, status, actor);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number, @CurrentActor() actor: Actor) {
    return this.reviews.remove(id, actor);
  }
}

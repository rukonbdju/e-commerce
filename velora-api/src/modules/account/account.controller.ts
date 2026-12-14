import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { CurrentUser, type AuthUser } from '../../common/decorators/current-user.decorator';
import { LimitPer15Min } from '../../common/decorators/limit.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { definedOnly, findOrFail } from '../../database/model-helpers';
import { User } from '../../database/models';
import { AuthService, toProfile, type Session } from '../auth/auth.service';
import { ChangePasswordDto } from '../auth/dto/change-password.dto';
import { RefreshCookie } from '../auth/refresh-cookie';
import { clientInfo } from '../auth/token.service';
import { CreateAddressDto, UpdateAddressDto, UpdateProfileDto } from './account.dto';
import { AddressesService } from './addresses.service';

@Controller('account')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('CUSTOMER')
export class AccountController {
  constructor(
    private readonly addresses: AddressesService,
    private readonly auth: AuthService,
    private readonly cookie: RefreshCookie,
  ) {}

  @Get('profile')
  async getProfile(@CurrentUser() { id }: AuthUser) {
    return toProfile(await findOrFail(User, id));
  }

  @Patch('profile')
  async updateProfile(@CurrentUser() { id }: AuthUser, @Body() dto: UpdateProfileDto) {
    const user = await findOrFail(User, id);
    return toProfile(await user.update(definedOnly(dto)));
  }

  /** Responds like a login, because it ends every earlier session. */
  @Patch('password')
  @LimitPer15Min(5)
  async changePassword(
    @CurrentUser() { id }: AuthUser,
    @Body() dto: ChangePasswordDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<Session['body']> {
    const { refreshToken, body } = await this.auth.changePassword(id, dto, clientInfo(req));
    this.cookie.set(res, refreshToken);
    return body;
  }

  @Get('addresses')
  listAddresses(@CurrentUser() { id }: AuthUser) {
    return this.addresses.list(id);
  }

  @Post('addresses')
  addAddress(@CurrentUser() { id }: AuthUser, @Body() dto: CreateAddressDto) {
    return this.addresses.create(id, dto);
  }

  @Patch('addresses/:id')
  updateAddress(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateAddressDto,
  ) {
    return this.addresses.update(user.id, id, dto);
  }

  @Delete('addresses/:id')
  removeAddress(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.addresses.remove(user.id, id);
  }
}

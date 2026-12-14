import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Query } from '@nestjs/common';
import { AdminOnly } from '../../common/decorators/admin-only.decorator';
import { CurrentActor, type Actor } from '../audit/audit';
import { BlacklistService } from './blacklist.service';
import { BlacklistPhoneDto, BlacklistQueryDto } from './customers.dto';

@Controller('admin/blacklist')
@AdminOnly()
export class BlacklistController {
  constructor(private readonly blacklist: BlacklistService) {}

  @Get()
  list(@Query() query: BlacklistQueryDto) {
    return this.blacklist.list(query);
  }

  @Post()
  add(@Body() dto: BlacklistPhoneDto, @CurrentActor() actor: Actor) {
    return this.blacklist.add(dto, actor);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number, @CurrentActor() actor: Actor) {
    return this.blacklist.remove(id, actor);
  }
}

import { Body, Controller, Get, Patch } from '@nestjs/common';
import { AdminOnly } from '../../common/decorators/admin-only.decorator';
import { CurrentActor, type Actor } from '../audit/audit';
import { ClearsStorefront } from '../revalidation/clears-storefront';
import { SettingsService } from './settings.service';
import { UpdateSettingsDto } from './update-settings.dto';

@Controller('settings')
export class SettingsController {
  constructor(private readonly settings: SettingsService) {}

  @Get('public')
  getPublic() {
    return this.settings.getPublic();
  }
}

@Controller('admin/settings')
@AdminOnly()
@ClearsStorefront('settings', 'home')
export class AdminSettingsController {
  constructor(private readonly settings: SettingsService) {}

  @Get()
  get() {
    return this.settings.get();
  }

  @Patch()
  update(@Body() dto: UpdateSettingsDto, @CurrentActor() actor: Actor) {
    return this.settings.update(dto, actor);
  }
}

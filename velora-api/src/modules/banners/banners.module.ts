import { Module } from '@nestjs/common';
import { MediaModule } from '../media/media.module';
import { RevalidationModule } from '../revalidation/revalidation.module';
import { AdminBannersController, BannersController } from './banners.controller';

@Module({
  imports: [MediaModule, RevalidationModule],
  controllers: [BannersController, AdminBannersController],
})
export class BannersModule {}

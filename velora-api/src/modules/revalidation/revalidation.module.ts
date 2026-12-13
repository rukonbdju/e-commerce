import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createTagSender, RevalidationService, TAG_SENDER } from './revalidation.service';

@Module({
  providers: [
    RevalidationService,
    { provide: TAG_SENDER, inject: [ConfigService], useFactory: createTagSender },
  ],
  exports: [RevalidationService],
})
export class RevalidationModule {}

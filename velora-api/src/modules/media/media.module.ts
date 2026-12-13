import ImageKit from '@imagekit/nodejs';
import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { FILE_STORE, MediaService, type FileStore } from './media.service';

@Module({
  providers: [
    MediaService,
    {
      provide: FILE_STORE,
      inject: [ConfigService],
      useFactory: (config: ConfigService): FileStore =>
        new ImageKit({
          privateKey: config.getOrThrow<string>('IMAGEKIT_PRIVATE_KEY'),
          timeout: 30_000, // Nginx gives up on the whole request after 60 s
        }).files,
    },
  ],
  exports: [MediaService],
})
export class MediaModule {}

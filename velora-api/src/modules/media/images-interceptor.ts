import { type CallHandler, type ExecutionContext, PayloadTooLargeException } from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { apiError } from '../../common/api-error';

/** Reads up to 8 files of 5 MB from the `images` form field into memory. */
export class ImagesInterceptor extends FilesInterceptor('images', undefined, {
  limits: { files: 8, fileSize: 5 * 1024 * 1024 },
}) {
  override async intercept(context: ExecutionContext, next: CallHandler) {
    try {
      return await super.intercept(context, next);
    } catch (error) {
      // SRS-FR-010 asks for 400 where Nest responds 413.
      if (!(error instanceof PayloadTooLargeException)) throw error;
      const message = 'Each image can be up to 5 MB.';
      throw apiError(400, 'IMAGE_TOO_LARGE', message, [{ field: 'images', messages: [message] }]);
    }
  }
}

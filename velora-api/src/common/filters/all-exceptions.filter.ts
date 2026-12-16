import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';
import { ForeignKeyConstraintError, UniqueConstraintError } from 'sequelize';

interface ErrorInfo {
  status: number;
  code: string;
  message: string;
  details?: unknown[];
}

/** What people can understand or fix, by unique index. */
const DUPLICATES: Record<string, { code: string; field?: string; message: string }> = {
  UQ_blacklist_phone: {
    code: 'PHONE_ALREADY_BLACKLISTED',
    field: 'phone',
    message: 'This phone number is already on the blacklist.',
  },
  UQ_rev_user_prod: {
    code: 'ALREADY_REVIEWED',
    message: 'You have already reviewed this product.',
  },
  UQ_var_combo: {
    code: 'DUPLICATE_VARIANT',
    field: 'sizeId',
    message: 'This product already has a variant with this size and color.',
  },
  UQ_var_sku: { code: 'DUPLICATE_SKU', field: 'sku', message: 'This SKU is already in use.' },
  UQ_coupon_code: {
    code: 'COUPON_CODE_TAKEN',
    field: 'code',
    message: 'This coupon code is already in use.',
  },
  ...Object.fromEntries(
    ['UQ_age_slug', 'UQ_cat_slug', 'UQ_brand_slug', 'UQ_prod_slug'].map((index) => [
      index,
      {
        code: 'SLUG_TAKEN',
        field: 'slug',
        message: 'This slug is already in use, possibly by a deleted record.',
      },
    ]),
  ),
  ...Object.fromEntries(
    ['UQ_age_name', 'UQ_brand_name', 'UQ_color_name', 'UQ_dz_name', 'UQ_size_name_group'].map(
      (index) => [
        index,
        { code: 'NAME_TAKEN', field: 'name', message: 'This name is already in use.' },
      ],
    ),
  ),
};

const ROW_IS_REFERENCED = 1451; // MariaDB errno; 1452 means the referenced row is missing

const codeFor = (status: number): string => HttpStatus[status] ?? 'ERROR';

/** Turns every error into the standard envelope, without exposing internals. */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const { status, code, message, details = [] } = this.describe(exception);
    const res = host.switchToHttp().getResponse<Response>();
    if (res.headersSent) return;
    res.status(status).json({
      success: false,
      error: { code, message, details },
      timestamp: new Date().toISOString(),
    });
  }

  private describe(exception: unknown): ErrorInfo {
    if (exception instanceof HttpException) return this.describeHttp(exception);
    if (exception instanceof UniqueConstraintError) {
      const duplicate = DUPLICATES[Object.keys(exception.fields)[0] ?? ''];
      if (duplicate) {
        const { code, field, message } = duplicate;
        const details = field ? [{ field, messages: [message] }] : [];
        return { status: 409, code, message, details };
      }
      return { status: 409, code: 'CONFLICT', message: 'This record already exists.' };
    }
    if (exception instanceof ForeignKeyConstraintError) return this.describeReference(exception);
    // Raised by Express middleware such as the body parser.
    if (exception instanceof Error && 'expose' in exception && 'statusCode' in exception) {
      const status = exception.statusCode;
      if (exception.expose === true && typeof status === 'number') {
        return { status, code: codeFor(status), message: exception.message };
      }
    }
    // The stack of a database error leaves out its message.
    this.logger.error(
      `Unhandled error: ${String(exception)}`,
      exception instanceof Error ? exception.stack : undefined,
    );
    return { status: 500, code: codeFor(500), message: 'Something went wrong. Please try again.' };
  }

  private describeReference({ parent, fields }: ForeignKeyConstraintError): ErrorInfo {
    if ('errno' in parent && parent.errno === ROW_IS_REFERENCED) {
      const message = 'Other records use this one. Deactivate it instead of deleting it.';
      return { status: 409, code: 'RECORD_IN_USE', message };
    }
    const message = 'A selected record does not exist.';
    const details = Object.values(fields ?? {}).map((column) => ({
      field: column.replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase()),
      messages: [message],
    }));
    return { status: 400, code: 'INVALID_REFERENCE', message, details };
  }

  private describeHttp(exception: HttpException): ErrorInfo {
    const status = exception.getStatus();
    if (status === 429) {
      const message = 'Too many requests. Please try again later.';
      return { status, code: 'RATE_LIMITED', message };
    }
    const response = exception.getResponse();
    const body: Partial<ErrorInfo> = typeof response === 'object' ? response : {};
    return {
      status,
      code: body.code ?? codeFor(status),
      message: body.message ?? exception.message,
      details: body.details,
    };
  }
}

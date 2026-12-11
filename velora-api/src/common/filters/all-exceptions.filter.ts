import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';
import { UniqueConstraintError } from 'sequelize';

interface ErrorInfo {
  status: number;
  code: string;
  message: string;
  details?: unknown[];
}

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
      return { status: 409, code: 'CONFLICT', message: 'This record already exists.' };
    }
    // Raised by Express middleware such as the body parser.
    if (exception instanceof Error && 'expose' in exception && 'statusCode' in exception) {
      const status = exception.statusCode;
      if (exception.expose === true && typeof status === 'number') {
        return { status, code: codeFor(status), message: exception.message };
      }
    }
    this.logger.error(
      'Unhandled error',
      exception instanceof Error ? exception.stack : String(exception),
    );
    return { status: 500, code: codeFor(500), message: 'Something went wrong. Please try again.' };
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

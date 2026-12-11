import type { ArgumentsHost } from '@nestjs/common';
import { BadRequestException, HttpException, Logger, NotFoundException } from '@nestjs/common';
import { ThrottlerException } from '@nestjs/throttler';
import { UniqueConstraintError } from 'sequelize';
import { apiError } from '../api-error';
import { AllExceptionsFilter } from './all-exceptions.filter';

function handle(exception: unknown): { status: number; body: unknown } {
  const json = jest.fn<unknown, [unknown]>();
  const status = jest.fn<unknown, [number]>().mockReturnValue({ json });
  const host = { switchToHttp: () => ({ getResponse: () => ({ status, headersSent: false }) }) };
  new AllExceptionsFilter().catch(exception, host as unknown as ArgumentsHost);
  return { status: status.mock.calls[0]![0], body: json.mock.calls[0]![0] };
}

const body = (code: string, message: unknown, details: unknown = []) => ({
  success: false,
  error: { code, message, details },
  timestamp: expect.stringMatching(/^\d{4}-.*Z$/) as string,
});

describe('AllExceptionsFilter', () => {
  it('keeps the code, message and details of an API error', () => {
    expect(handle(apiError(409, 'INSUFFICIENT_STOCK', 'Not enough.', [{ variantId: 1 }]))).toEqual({
      status: 409,
      body: body('INSUFFICIENT_STOCK', 'Not enough.', [{ variantId: 1 }]),
    });
  });

  it('derives a code from the status', () => {
    expect(handle(new NotFoundException('Nope'))).toEqual({
      status: 404,
      body: body('NOT_FOUND', 'Nope'),
    });
    expect(handle(new BadRequestException())).toMatchObject({
      body: { error: { code: 'BAD_REQUEST' } },
    });
    expect(handle(new HttpException('Plain', 403))).toMatchObject({
      body: body('FORBIDDEN', 'Plain'),
    });
  });

  it('reports rate limiting as RATE_LIMITED', () => {
    expect(handle(new ThrottlerException())).toEqual({
      status: 429,
      body: body('RATE_LIMITED', 'Too many requests. Please try again later.'),
    });
  });

  it('reports a duplicate row as a conflict without leaking the query', () => {
    expect(handle(new UniqueConstraintError({ message: 'UQ_users_email' }))).toEqual({
      status: 409,
      body: body('CONFLICT', 'This record already exists.'),
    });
  });

  it('keeps the status of body-parser errors', () => {
    const error = Object.assign(new Error('too large'), { statusCode: 413, expose: true });
    expect(handle(error)).toEqual({ status: 413, body: body('PAYLOAD_TOO_LARGE', 'too large') });
  });

  it.each([new Error('SELECT password_hash'), 'text', null])('hides %p behind a 500', (error) => {
    const log = jest.spyOn(Logger.prototype, 'error').mockImplementation();
    expect(handle(error)).toEqual({
      status: 500,
      body: body('INTERNAL_SERVER_ERROR', 'Something went wrong. Please try again.'),
    });
    expect(log).toHaveBeenCalled();
  });
});

import { applyDecorators } from '@nestjs/common';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsDate,
  IsInt,
  IsISO8601,
  IsNotEmpty,
  IsNumber,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateBy,
  ValidateIf,
  type ValidationOptions,
} from 'class-validator';
import { stripHtml } from '../utils/strip-html.util';
import { isValidBdPhone, normalizeBdPhone } from '../utils/bd-phone.util';

/** Transforms strings and leaves anything else for validation to reject. */
export const TransformString = (fn: (value: string) => unknown) =>
  Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? fn(value) : value));

/** May be left out but not set to null. For nullable fields use IsOptional. */
export const MayOmit = () => ValidateIf((_dto, value) => value !== undefined);

/** Trimmed, non-empty text, or with `each` a list of them (not trimmed). */
export const IsText = (maxLength: number, options?: { each: true }) =>
  applyDecorators(
    TransformString((value) => value.trim()),
    IsString(options),
    IsNotEmpty(options),
    MaxLength(maxLength, options),
  );

/** Text that anyone may read later, so it loses its HTML first. */
export const IsPlainText = (maxLength: number) =>
  applyDecorators(
    // Too long: left for MaxLength to reject.
    TransformString((value) => (value.length > maxLength ? value : stripHtml(value).trim())),
    IsString(),
    IsNotEmpty(),
    MaxLength(maxLength),
  );

export const IsSlug = (maxLength: number) =>
  applyDecorators(
    MaxLength(maxLength),
    Matches(/^[a-z0-9]+(-[a-z0-9]+)*$/, {
      message: '$property may only contain a-z, 0-9 and single hyphens',
    }),
  );

export const IsId = () => applyDecorators(IsInt(), Min(1));

/** A BDT amount that fits DECIMAL(10,2). */
export const IsMoney = () =>
  applyDecorators(
    IsNumber(
      { maxDecimalPlaces: 2 },
      { message: '$property must be a number with at most 2 decimals' },
    ),
    Min(0),
    Max(99_999_999.99),
  );

const INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;

/** An ISO 8601 time with its offset, such as 2026-01-31T18:00:00Z. Becomes a Date. */
export const IsInstant = () =>
  applyDecorators(
    TransformString((value) => (INSTANT.test(value) ? new Date(value) : value)),
    IsDate({ message: '$property must be a date and time' }),
  );

/** Makes a failure respond with this code instead of VALIDATION_ERROR (see app.setup.ts). */
export const withCode = (code: string): ValidationOptions => ({ context: { code } });

export const IsBdPhone = (options?: ValidationOptions) =>
  applyDecorators(
    TransformString((value) => (isValidBdPhone(value) ? normalizeBdPhone(value) : value)),
    ValidateBy(
      {
        name: 'isBdPhone',
        validator: {
          validate: (value) => typeof value === 'string' && isValidBdPhone(value),
          defaultMessage: () => 'phone must be a Bangladesh mobile number',
        },
      },
      options,
    ),
  );

// Query strings hold only text, so these convert before validating.

export const QueryId = () =>
  applyDecorators(
    Type(() => Number),
    IsId(),
  );

export const QueryMoney = () =>
  applyDecorators(
    Type(() => Number),
    IsMoney(),
  );

export const QueryBoolean = () =>
  applyDecorators(
    TransformString((value) => ({ true: true, false: false })[value] ?? value),
    IsBoolean(),
  );

/** `a,b` becomes `['a', 'b']`. */
export const QueryList = () =>
  applyDecorators(
    TransformString((value) => value.split(',').map((item) => item.trim())),
    IsString({ each: true }),
    MaxLength(120, { each: true }),
  );

/** A calendar day such as 2026-01-31. */
export const QueryDay = () =>
  applyDecorators(Matches(/^\d{4}-\d{2}-\d{2}$/), IsISO8601({ strict: true }));

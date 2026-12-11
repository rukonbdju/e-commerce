import { applyDecorators } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { IsEmail, IsString, Matches, MaxLength, MinLength, ValidateBy } from 'class-validator';

/** Transforms strings and leaves anything else for validation to reject. */
export const TransformString = (fn: (value: string) => string) =>
  Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? fn(value) : value));

export const IsAccountEmail = () =>
  applyDecorators(
    TransformString((value) => value.trim().toLowerCase()),
    IsEmail(),
    MaxLength(191),
  );

// bcrypt ignores everything after 72 bytes.
const MAX_PASSWORD_BYTES = 72;

export const IsNewPassword = () =>
  applyDecorators(
    IsString(),
    MinLength(8),
    Matches(/\p{L}/u, { message: 'password must contain a letter' }),
    Matches(/\d/, { message: 'password must contain a number' }),
    ValidateBy({
      name: 'maxPasswordBytes',
      validator: {
        validate: (value) =>
          typeof value === 'string' && Buffer.byteLength(value) <= MAX_PASSWORD_BYTES,
        defaultMessage: () => 'password is too long',
      },
    }),
  );

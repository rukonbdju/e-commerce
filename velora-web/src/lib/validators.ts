// Keep in step with velora-api/src/common/utils/bd-phone.util.ts.
const BD_PHONE = /^(?:\+?88)?(01[3-9]\d{8})$/;

/** Returns a Bangladesh mobile number as 01XXXXXXXXX, or undefined if it is not one. */
export function parseBdPhone(phone: string): string | undefined {
  return BD_PHONE.exec(phone.replace(/[\s-]/g, ''))?.[1];
}

export const PHONE_ERROR = 'Enter a mobile number such as 01712345678.';

// Keep in step with IsNewPassword in velora-api/src/modules/auth/dto/field-decorators.ts.
export const PASSWORD_RULES: readonly { label: string; test: (password: string) => boolean }[] = [
  { label: 'At least 8 characters', test: (password) => password.length >= 8 },
  { label: 'A letter', test: (password) => /\p{L}/u.test(password) },
  { label: 'A number', test: (password) => /\d/.test(password) },
];

export const isStrongPassword = (password: string): boolean =>
  PASSWORD_RULES.every(({ test }) => test(password));

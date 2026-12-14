import { describe, expect, it } from 'vitest';
import { isStrongPassword, parseBdPhone } from './validators';

// The same cases as velora-api/src/common/utils/bd-phone.util.spec.ts.
describe('parseBdPhone', () => {
  it.each([
    ['01712345678', '01712345678'],
    ['+8801712345678', '01712345678'],
    ['8801912345678', '01912345678'],
    [' 018-1234-5678 ', '01812345678'],
  ])('normalizes %s', (input, expected) => {
    expect(parseBdPhone(input)).toBe(expected);
  });

  it.each(['01112345678', '0171234567', '017123456789', '02712345678', 'invalid-phone', ''])(
    'rejects "%s"',
    (input) => {
      expect(parseBdPhone(input)).toBeUndefined();
    },
  );
});

it('asks for 8 characters with a letter and a number', () => {
  expect(isStrongPassword('secret12')).toBe(true);
  expect(isStrongPassword('গোপনকথা১2')).toBe(true);
  for (const weak of ['secret1', 'secretsecret', '12345678']) {
    expect(isStrongPassword(weak)).toBe(false);
  }
});

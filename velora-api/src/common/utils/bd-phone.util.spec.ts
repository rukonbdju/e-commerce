import { isValidBdPhone, normalizeBdPhone } from './bd-phone.util';

describe('Bangladesh mobile numbers', () => {
  it.each([
    ['01712345678', '01712345678'],
    ['+8801712345678', '01712345678'],
    ['8801912345678', '01912345678'],
    [' 018-1234-5678 ', '01812345678'],
  ])('normalizes %p', (input, expected) => {
    expect(isValidBdPhone(input)).toBe(true);
    expect(normalizeBdPhone(input)).toBe(expected);
  });

  it.each(['01112345678', '0171234567', '017123456789', '02712345678', 'invalid-phone', ''])(
    'rejects %p',
    (input) => {
      expect(isValidBdPhone(input)).toBe(false);
      expect(() => normalizeBdPhone(input)).toThrow('INVALID_BD_PHONE');
    },
  );
});

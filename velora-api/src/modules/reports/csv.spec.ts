import { csvRow } from './csv';

describe('csvRow', () => {
  it('joins cells and ends the line as RFC 4180 asks', () => {
    expect(csvRow(['VLR-1', 3080, null, 80.5])).toBe('VLR-1,3080,,80.5\r\n');
  });

  it('quotes commas, quotes and line breaks', () => {
    expect(csvRow(['Rahman, F', 'the "big" one', 'a\nb'])).toBe(
      '"Rahman, F","the ""big"" one","a\nb"\r\n',
    );
  });

  it.each(['=1+1', '+880', '-2', '@SUM(A1)', '\tx', '  =1+1'])(
    'keeps spreadsheets from running %j as a formula',
    (text) => {
      expect(csvRow([text])).toBe(`'${text}\r\n`);
    },
  );

  it('leaves negative numbers alone', () => {
    expect(csvRow([-5])).toBe('-5\r\n');
  });
});

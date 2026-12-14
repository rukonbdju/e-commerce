export type CsvCell = string | number | null;

/** Spreadsheets run text that starts like this as a formula. */
const FORMULA = /^\s*[=+\-@\t\r]/;

function csvCell(cell: CsvCell): string {
  if (cell === null) return '';
  if (typeof cell === 'number') return String(cell);
  const text = FORMULA.test(cell) ? `'${cell}` : cell;
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export const csvRow = (cells: CsvCell[]): string => `${cells.map(csvCell).join(',')}\r\n`;

/** Adding decimals can leave errors such as 0.30000000000000004. */
export const toMoney = (amount: number): number => Math.round(amount * 100) / 100;

/** Works in whole numbers, so that halves round up reliably. */
export function percentOf(amount: number, percent: number): number {
  return Math.round((Math.round(amount * 100) * Math.round(percent * 100)) / 10_000) / 100;
}

/** `৳1,500`, with decimals only when there are any. */
export function formatBdt(amount: number): string {
  const digits = Number.isInteger(amount) ? 0 : 2;
  return `৳${amount.toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })}`;
}

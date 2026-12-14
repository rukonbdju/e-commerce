// Locale and time zone are explicit so server and browser output match during hydration.
const LOCALE = 'en-BD';

/** Formats an amount in BDT, showing decimals only when there are any. */
export function formatBDT(amount: number | string): string {
  const value = Number(amount);
  const digits = Number.isInteger(value) ? 0 : 2;
  return new Intl.NumberFormat(LOCALE, {
    style: 'currency',
    currency: 'BDT',
    currencyDisplay: 'narrowSymbol',
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}

const dateFormat = new Intl.DateTimeFormat(LOCALE, { timeZone: 'Asia/Dhaka', dateStyle: 'medium' });

/** Formats a UTC timestamp as a date in Dhaka. */
export function formatDate(value: string | Date): string {
  return dateFormat.format(new Date(value));
}

const dateTimeFormat = new Intl.DateTimeFormat(LOCALE, {
  timeZone: 'Asia/Dhaka',
  dateStyle: 'medium',
  timeStyle: 'short',
});

/** Formats a UTC timestamp as a date and time in Dhaka. */
export function formatDateTime(value: string | Date): string {
  return dateTimeFormat.format(new Date(value));
}

const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000; // all year

/** A UTC timestamp as the Dhaka time for a `datetime-local` input. */
export function toDhakaInput(value: string): string {
  return new Date(Date.parse(value) + DHAKA_OFFSET_MS).toISOString().slice(0, 16);
}

/** The day in Dhaka some days ago, such as 2026-01-31 for a `date` input. */
export function dhakaDay(daysAgo = 0): string {
  return toDhakaInput(new Date(Date.now() - daysAgo * 86_400_000).toISOString()).slice(0, 10);
}

/** The UTC timestamp of a Dhaka time from a `datetime-local` input. */
export function fromDhakaInput(value: string): string {
  return new Date(`${value}+06:00`).toISOString();
}

/** `MANUAL_RESTOCK` becomes `Manual restock`. */
export function formatEnum(value: string): string {
  const words = value.toLowerCase().replaceAll('_', ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Whole percent off, rounded down so that it never overstates the discount. */
export function discountPercent(price: number, salePrice: number): number {
  const [full, reduced] = [Math.round(price * 100), Math.round(salePrice * 100)];
  return Math.floor(((full - reduced) * 100) / full);
}

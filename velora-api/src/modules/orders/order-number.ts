import { dhakaDay } from '../../common/utils/dhaka-date.util';

/** Every number of one day starts like this: `VLR-20261211-`. */
export const orderNumberStart = (prefix: string, now: Date): string =>
  `${prefix}-${dhakaDay(now).replaceAll('-', '')}-`;

/** `previous` is the last number with this start. The sequence has at least 4 digits. */
export function nextOrderNumber(start: string, previous?: string): string {
  const last = previous ? Number(previous.slice(start.length)) : 0;
  return start + String(last + 1).padStart(4, '0');
}

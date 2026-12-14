import { Op } from 'sequelize';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Days in Dhaka, both included. */
export interface DayRange {
  from?: string;
  to?: string;
}

/** The time in Dhaka (always UTC+6), such as 2026-01-31 18:05. */
export const dhakaMinute = (time: Date): string =>
  new Date(time.getTime() + 6 * 60 * 60 * 1000).toISOString().slice(0, 16).replace('T', ' ');

/** The day in Dhaka at this moment, such as 2026-01-31. */
export const dhakaDay = (time: Date): string => dhakaMinute(time).slice(0, 10);

/** The last `count` days in Dhaka, up to and including the one of `now`. */
export const lastDhakaDays = (count: number, now: Date): string[] =>
  Array.from({ length: count }, (_, index) =>
    dhakaDay(new Date(now.getTime() - (count - 1 - index) * DAY_MS)),
  );

/** Midnight in Dhaka on a day such as 2026-01-31. */
export const startOfDhakaDay = (day: string) => new Date(`${day}T00:00:00+06:00`);

/** When the next day starts. */
export const endOfDhakaDay = (day: string) => new Date(startOfDhakaDay(day).getTime() + DAY_MS);

/** Matches UTC times from the start of `from` to the end of `to`. */
export function dhakaDays({ from, to }: DayRange) {
  return {
    ...(from && { [Op.gte]: startOfDhakaDay(from) }),
    ...(to && { [Op.lt]: endOfDhakaDay(to) }),
  };
}

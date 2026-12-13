import { Op } from 'sequelize';

const DAY_MS = 24 * 60 * 60 * 1000;

/** The day in Dhaka at this moment, such as 2026-01-31. */
export const dhakaDay = (time: Date): string =>
  new Date(time.getTime() + 6 * 60 * 60 * 1000).toISOString().slice(0, 10);

/** Midnight in Dhaka (always UTC+6) on a day such as 2026-01-31. */
const startOfDhakaDay = (day: string) => new Date(`${day}T00:00:00+06:00`);

/** Matches UTC times from the start of `from` to the end of `to`, as Dhaka days. */
export function dhakaDays({ from, to }: { from?: string; to?: string }) {
  return {
    ...(from && { [Op.gte]: startOfDhakaDay(from) }),
    ...(to && { [Op.lt]: new Date(startOfDhakaDay(to).getTime() + DAY_MS) }),
  };
}

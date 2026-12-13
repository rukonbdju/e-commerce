import { Throttle } from '@nestjs/throttler';

/** Requests per IP address. */
export const LimitPer15Min = (limit: number) => Throttle({ default: { limit, ttl: 15 * 60_000 } });

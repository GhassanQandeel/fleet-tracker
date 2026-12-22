import { randomBetween, type Random } from "./random.js";

const FIRST_DELAY_MS = 1_000;
const MAX_DELAY_MS = 10_000;

/**
 * Waits 1, 2, 4, 8 and then always 10 seconds. Each wait is changed by up to
 * 20%, so clients do not all reconnect at the same moment.
 */
export function reconnectDelay(failedAttempts: number, random?: Random): number {
  const delay = Math.min(FIRST_DELAY_MS * 2 ** failedAttempts, MAX_DELAY_MS);
  return delay * randomBetween(0.8, 1.2, random);
}

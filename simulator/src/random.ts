/** Returns a number from 0 up to 1, like Math.random. Tests pass their own. */
export type Random = () => number;

export function randomBetween(min: number, max: number, random: Random = Math.random): number {
  return min + random() * (max - min);
}

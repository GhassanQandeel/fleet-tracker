import { distanceBetween, type Point } from "./geo.js";

/** GPS moves by a few meters even when a car is parked, so small steps are noise. */
const MIN_STEP_METERS = 15;
/** After a longer jump, the old trail says nothing about how the driver got there. */
const MAX_STEP_METERS = 500;
const MAX_TRAIL_POINTS = 100;

/**
 * Adds a point to a trail, oldest point first. The backend and the dashboard
 * both use this, so their trails are the same. Returns the same array when the
 * driver has not really moved.
 */
export function addToTrail(trail: Point[], { lat, lng }: Point): Point[] {
  const next = { lat, lng };
  const last = trail.at(-1);
  if (!last) return [next];

  const step = distanceBetween(last, next);
  if (step <= MIN_STEP_METERS) return trail;
  if (step > MAX_STEP_METERS) return [next];
  return [...trail, next].slice(-MAX_TRAIL_POINTS);
}

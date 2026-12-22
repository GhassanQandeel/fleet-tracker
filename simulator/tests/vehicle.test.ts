import { describe, expect, it } from "vitest";
import { distanceBetween, offsetPoint } from "../src/geo.js";
import type { Random } from "../src/random.js";
import { RoutePath } from "../src/routePath.js";
import { Vehicle } from "../src/vehicle.js";

const start = { lat: 31.905, lng: 35.204 };
// Straight and longer than any test drive, so distance on the map is distance driven
const straightRoad = new RoutePath([start, offsetPoint(start, 200_000, 0)]);

/** Gives the same "random" numbers on every run (mulberry32). */
function seededRandom(seed: number): Random {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

/** Drives for two hours in one second steps and returns the speed of each step in km/h. */
function driveAndMeasure(seed: number): number[] {
  const vehicle = new Vehicle(straightRoad, 0, seededRandom(seed));
  return Array.from({ length: 7_200 }, () => {
    const before = vehicle.position;
    vehicle.advance(1);
    return distanceBetween(before, vehicle.position) * 3.6;
  });
}

describe("Vehicle", () => {
  it.each([1, 2, 3])("drives at city speeds that change (seed %i)", (seed) => {
    const moving = driveAndMeasure(seed).filter((speed) => speed > 0.01);

    expect(Math.max(...moving)).toBeLessThanOrEqual(50.01);
    expect(new Set(moving.map(Math.round)).size).toBeGreaterThan(10);
    // Only the step where a stop ends can be slower than the minimum speed
    const slow = moving.filter((speed) => speed < 19.99);
    expect(slow.length).toBeLessThan(moving.length * 0.05);
  });

  it.each([1, 2, 3])("sometimes stops for 10 to 30 seconds (seed %i)", (seed) => {
    const steps = driveAndMeasure(seed).map((speed) => (speed > 0.01 ? "d" : "s")).join("");
    const stops = steps.split(/d+/).filter(Boolean).map((stop) => stop.length);
    const complete = steps.endsWith("s") ? stops.slice(0, -1) : stops;

    expect(complete.length).toBeGreaterThan(20);
    // Only whole seconds without movement are counted, so 10.5s is seen as 10
    expect(Math.min(...complete)).toBeGreaterThanOrEqual(10);
    expect(Math.max(...complete)).toBeLessThanOrEqual(30);
  });

  it("drives the distance that matches its speed", () => {
    const vehicle = new Vehicle(straightRoad, 0, () => 0.5);
    vehicle.advance(10);

    // Halfway between 20 and 50 km/h is 35 km/h
    expect(distanceBetween(start, vehicle.position)).toBeCloseTo((35 / 3.6) * 10, 1);
  });

  it("reports a GPS position within a few meters of the real one", () => {
    const vehicle = new Vehicle(straightRoad, 500, seededRandom(4));
    const errors = Array.from({ length: 1_000 }, () =>
      distanceBetween(vehicle.position, vehicle.readGps()),
    );

    expect(Math.max(...errors)).toBeLessThan(6);
    expect(Math.max(...errors)).toBeGreaterThan(3);
  });
});

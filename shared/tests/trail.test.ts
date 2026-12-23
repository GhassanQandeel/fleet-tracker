import { describe, expect, it } from "vitest";
import { offsetPoint, type Point } from "../src/geo.js";
import { addToTrail } from "../src/trail.js";

const start = { lat: 31.905, lng: 35.204 };
const metersNorth = (meters: number) => offsetPoint(start, meters, 0);

describe("addToTrail", () => {
  it("starts with the first point", () => {
    expect(addToTrail([], start)).toEqual([start]);
  });

  it("adds a point only after more than 15 meters", () => {
    const trail = [start];

    expect(addToTrail(trail, metersNorth(14.9))).toBe(trail);
    expect(addToTrail(trail, metersNorth(15.1))).toEqual([start, metersNorth(15.1)]);
  });

  it("measures from the last saved point, so slow driving is not lost", () => {
    const steps = [10, 20, 30, 40].map(metersNorth);

    expect(steps.reduce(addToTrail, [start])).toEqual([start, metersNorth(20), metersNorth(40)]);
  });

  it("starts again after a jump of more than 500 meters", () => {
    const trail = [start, metersNorth(100)];

    expect(addToTrail(trail, metersNorth(599))).toEqual([...trail, metersNorth(599)]);
    expect(addToTrail(trail, metersNorth(601))).toEqual([metersNorth(601)]);
  });

  it("keeps only the last 100 points", () => {
    const points = Array.from({ length: 130 }, (_, index) => metersNorth(index * 20));
    const trail = points.reduce<Point[]>(addToTrail, []);

    expect(trail).toEqual(points.slice(-100));
  });

  it("saves only the position and leaves the old trail unchanged", () => {
    const trail = [start];
    const driver = { driverId: "driver-1", ...metersNorth(20), timestamp: 1, lastSeenAt: 1 };

    expect(addToTrail(trail, driver)).toEqual([start, metersNorth(20)]);
    expect(trail).toEqual([start]);
  });
});

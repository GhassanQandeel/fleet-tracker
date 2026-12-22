import { describe, expect, it } from "vitest";
import { distanceBetween, offsetPoint } from "../src/geo.js";
import { RoutePath } from "../src/routePath.js";
import routes from "../src/routes.json" with { type: "json" };

const ramallah = { lat: 31.905, lng: 35.204 };

describe("geo", () => {
  it("measures real distances", () => {
    // One degree of latitude is about 111.2 km everywhere
    expect(distanceBetween({ lat: 31, lng: 35 }, { lat: 32, lng: 35 })).toBeCloseTo(111_195, -1);
    // One degree of longitude gets shorter away from the equator
    expect(distanceBetween({ lat: 60, lng: 35 }, { lat: 60, lng: 36 })).toBeCloseTo(55_597, -2);
  });

  it("moves a point by the requested meters", () => {
    expect(distanceBetween(ramallah, offsetPoint(ramallah, 30, 40))).toBeCloseTo(50, 1);
    expect(offsetPoint(ramallah, 10, 0).lat).toBeGreaterThan(ramallah.lat);
    expect(offsetPoint(ramallah, 0, 10).lng).toBeGreaterThan(ramallah.lng);
  });
});

describe("RoutePath", () => {
  const corner = offsetPoint(ramallah, 100, 0);
  const end = offsetPoint(corner, 0, 300);
  const path = new RoutePath([ramallah, corner, end, ramallah]);

  it("finds points along the streets", () => {
    expect(path.pointAt(0)).toEqual(ramallah);
    expect(distanceBetween(path.pointAt(50), offsetPoint(ramallah, 50, 0))).toBeLessThan(0.1);
    expect(distanceBetween(path.pointAt(100), corner)).toBeLessThan(0.1);
    expect(distanceBetween(path.pointAt(250), offsetPoint(corner, 0, 150))).toBeLessThan(0.1);
  });

  it("starts again after the end of the loop", () => {
    const again = path.pointAt(path.length * 3 + 50);
    expect(distanceBetween(again, path.pointAt(50))).toBeLessThan(0.1);
  });

  it("refuses a route without a length", () => {
    expect(() => new RoutePath([])).toThrow("two different points");
    expect(() => new RoutePath([ramallah, ramallah])).toThrow("two different points");
  });
});

describe("saved routes", () => {
  it.each(routes)("$name is a closed loop inside Ramallah and Al-Bireh", ({ points }) => {
    expect(points.at(-1)).toEqual(points[0]);
    for (const [index, point] of points.entries()) {
      expect(distanceBetween(point, ramallah)).toBeLessThan(5_000);
      expect(distanceBetween(point, points[index + 1] ?? point)).toBeLessThan(300);
    }
  });
});

import { distanceBetween, offsetPoint } from "@fleet/shared";
import { describe, expect, it } from "vitest";
import { RoutePath } from "../src/routePath.js";
import routes from "../src/routes.json" with { type: "json" };

const ramallah = { lat: 31.905, lng: 35.204 };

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

import { describe, expect, it } from "vitest";
import { distanceBetween, offsetPoint } from "../src/geo.js";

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

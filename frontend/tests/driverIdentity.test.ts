import { describe, expect, it } from "vitest";
import { driverColor, driverLabel, sortDrivers } from "../src/state/driverIdentity";

const ids = (count: number) => Array.from({ length: count }, (_, index) => `driver-${index + 1}`);

describe("driver identity", () => {
  it("gives the first eight drivers different colors", () => {
    expect(new Set(ids(8).map(driverColor)).size).toBe(8);
  });

  it.each([
    ["driver-1", "1"],
    ["driver-100", "100"],
    ["truck-20251234", "234"],
    ["Ahmad", "AH"],
    ["x", "X"],
    ["x🚗", "X🚗"],
    [" Ahmad", "AH"],
  ])("labels %s as %s", (driverId, label) => {
    expect(driverLabel(driverId)).toBe(label);
  });

  it("sorts by number, not by letter", () => {
    const drivers = ["driver-10", "driver-2", "driver-1"].map((driverId) => ({
      driverId,
      lat: 0,
      lng: 0,
      timestamp: 0,
      lastSeenAt: 0,
    }));

    expect(sortDrivers(drivers).map((driver) => driver.driverId)).toEqual([
      "driver-1",
      "driver-2",
      "driver-10",
    ]);
  });
});

import { describe, expect, it } from "vitest";
import { MemoryDriverStore } from "../src/store/memoryDriverStore.js";

const NOW = 1_800_000_000_000;
const start = { lat: 31.95, lng: 35.91 };
const driver = { driverId: "driver-1", ...start, timestamp: NOW, lastSeenAt: NOW };

describe("MemoryDriverStore", () => {
  it("continues with the drivers and trails it is given", async () => {
    const store = new MemoryDriverStore([{ driver, trail: [start] }]);
    expect(await store.getAll()).toEqual([driver]);

    const moved = { ...driver, lat: 31.951, timestamp: NOW + 1 };
    expect(await store.saveIfNewer(moved)).toBe(true);

    expect(await store.getAll()).toEqual([moved]);
    expect(await store.getTrails()).toEqual([
      { driverId: "driver-1", points: [start, { lat: 31.951, lng: 35.91 }] },
    ]);
  });

  it("ignores a location that is older than the one it is given", async () => {
    const store = new MemoryDriverStore([{ driver, trail: [start] }]);

    expect(await store.saveIfNewer({ ...driver, lat: 31.951, timestamp: NOW - 1 })).toBe(false);
    expect(await store.getAll()).toEqual([driver]);
  });
});

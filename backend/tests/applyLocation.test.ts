import { beforeEach, describe, expect, it } from "vitest";
import { applyLocation, MAX_FUTURE_MS } from "../src/domain/applyLocation.js";
import { MemoryDriverStore } from "../src/store/memoryDriverStore.js";

const NOW = 1_800_000_000_000;
const location = { driverId: "driver-1", lat: 31.95, lng: 35.91, timestamp: NOW - 100 };

let store: MemoryDriverStore;

beforeEach(() => {
  store = new MemoryDriverStore();
});

describe("valid locations", () => {
  it("accepts the message format from the task and sets lastSeenAt", async () => {
    const driver = { ...location, lastSeenAt: NOW };

    expect(await applyLocation(store, location, NOW)).toEqual({ status: "accepted", driver });
    expect(await store.getAll()).toEqual([driver]);
  });

  it("accepts the optional type and drops unknown fields", async () => {
    const message = { ...location, type: "location", speed: 50 };

    expect(await applyLocation(store, message, NOW)).toEqual({
      status: "accepted",
      driver: { ...location, lastSeenAt: NOW },
    });
  });

  it("accepts coordinates exactly on the limits", async () => {
    const max = { ...location, driverId: "max", lat: 90, lng: 180 };
    const min = { ...location, driverId: "min", lat: -90, lng: -180 };

    expect((await applyLocation(store, max, NOW)).status).toBe("accepted");
    expect((await applyLocation(store, min, NOW)).status).toBe("accepted");
  });

  it("updates a returning driver instead of duplicating it", async () => {
    await applyLocation(store, location, NOW);
    await applyLocation(store, { ...location, lat: 32, timestamp: NOW + 2000 }, NOW + 2000);

    const drivers = await store.getAll();
    expect(drivers).toHaveLength(1);
    expect(drivers[0]).toMatchObject({ lat: 32, lastSeenAt: NOW + 2000 });
  });

  it("keeps different drivers separate", async () => {
    await applyLocation(store, location, NOW);
    await applyLocation(store, { ...location, driverId: "driver-2" }, NOW);

    expect(await store.getAll()).toHaveLength(2);
  });
});

describe("trails", () => {
  const drive = (driverId: string, lat: number, timestamp: number) =>
    applyLocation(store, { ...location, driverId, lat, timestamp }, NOW);

  it("remembers where each driver has been", async () => {
    await drive("driver-1", 31.95, NOW);
    await drive("driver-2", 31.8, NOW);
    await drive("driver-1", 31.951, NOW + 1);

    expect(await store.getTrails()).toEqual([
      {
        driverId: "driver-1",
        points: [
          { lat: 31.95, lng: location.lng },
          { lat: 31.951, lng: location.lng },
        ],
      },
      { driverId: "driver-2", points: [{ lat: 31.8, lng: location.lng }] },
    ]);
  });

  it("leaves out late, duplicate and invalid locations", async () => {
    await drive("driver-1", 31.95, NOW);
    await drive("driver-1", 31.951, NOW - 1);
    await drive("driver-1", 31.952, NOW);
    await drive("driver-1", 200, NOW + 1);

    const [trail] = await store.getTrails();
    expect(trail?.points).toEqual([{ lat: 31.95, lng: location.lng }]);
  });

  it("does not grow while the driver is parked", async () => {
    await drive("driver-1", 31.95, NOW);
    await drive("driver-1", 31.95001, NOW + 1); // about 1 meter

    const [trail] = await store.getTrails();
    expect(trail?.points).toHaveLength(1);
    expect(await store.getAll()).toMatchObject([{ lat: 31.95001 }]);
  });
});

describe("invalid locations", () => {
  it.each([
    ["lat above 90", { ...location, lat: 90.1 }],
    ["lat below -90", { ...location, lat: -90.1 }],
    ["lng above 180", { ...location, lng: 180.1 }],
    ["lng below -180", { ...location, lng: -180.1 }],
    ["lat sent as text", { ...location, lat: "31.95" }],
    ["empty driverId", { ...location, driverId: "" }],
    ["driverId with only spaces", { ...location, driverId: "   " }],
    ["invisible driverId", { ...location, driverId: "\u200b" }],
    ["driverId over 64 characters", { ...location, driverId: "a".repeat(65) }],
    ["missing timestamp", { driverId: "driver-1", lat: 1, lng: 1 }],
    ["wrong type", { ...location, type: "auth" }],
    ["null", null],
    ["not an object", "hello"],
  ])("rejects %s and stores nothing", async (_name, message) => {
    const result = await applyLocation(store, message, NOW);

    expect(result).toEqual({ status: "invalid", reason: expect.stringMatching(/.+/) });
    expect(await store.getAll()).toEqual([]);
  });

  it("says which field is wrong", async () => {
    const result = await applyLocation(store, { ...location, lat: 200 }, NOW);

    expect(result).toMatchObject({ reason: expect.stringContaining("lat") });
  });
});

describe("timestamps", () => {
  it.each([
    ["older", location.timestamp - 1],
    ["duplicate", location.timestamp],
  ])("ignores an %s timestamp and keeps the stored state", async (_name, timestamp) => {
    await applyLocation(store, location, NOW);
    const result = await applyLocation(store, { ...location, lat: 0, timestamp }, NOW + 5000);

    expect(result).toEqual({ status: "ignored" });
    expect(await store.getAll()).toEqual([{ ...location, lastSeenAt: NOW }]);
  });

  it("allows up to 60s ahead of the server and rejects anything later", async () => {
    const limit = NOW + MAX_FUTURE_MS;

    expect(await applyLocation(store, { ...location, timestamp: limit + 1 }, NOW)).toMatchObject({
      status: "invalid",
    });
    expect(await applyLocation(store, { ...location, timestamp: limit }, NOW)).toMatchObject({
      status: "accepted",
    });
  });

  it("continues when the saved time is wrong, because a clock was far ahead", async () => {
    const wrongNow = NOW + 5 * 60 * 60 * 1000;
    await applyLocation(store, { ...location, timestamp: wrongNow }, wrongNow);

    expect(await applyLocation(store, location, NOW)).toMatchObject({ status: "accepted" });
    expect(await store.getAll()).toEqual([{ ...location, lastSeenAt: NOW }]);
  });

  it("keeps the newest location when two updates arrive together", async () => {
    const newer = { ...location, timestamp: location.timestamp + 10 };

    const results = await Promise.all([
      applyLocation(store, newer, NOW),
      applyLocation(store, location, NOW),
    ]);

    expect(results.map((result) => result.status)).toEqual(["accepted", "ignored"]);
    expect(await store.getAll()).toMatchObject([{ timestamp: newer.timestamp }]);
  });
});

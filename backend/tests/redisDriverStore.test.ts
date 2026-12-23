import type { DriverState } from "@fleet/shared";
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { RedisDriverStore } from "../src/store/redisDriverStore.js";
import { FakeRedis } from "./helpers/fakeRedis.js";

const NOW = 1_800_000_000_000;
const SECOND = 1_000;
const start = { lat: 31.95, lng: 35.91 };

function driver(driverId: string, changes: Partial<DriverState> = {}): DriverState {
  return { driverId, ...start, timestamp: NOW, lastSeenAt: NOW, ...changes };
}

async function openStore(redis: FakeRedis) {
  const store = await RedisDriverStore.load(redis);
  onTestFinished(() => store.close());
  return store;
}

let redis: FakeRedis;

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  redis = new FakeRedis();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("saving", () => {
  it("saves changed drivers with their trail once a second, for one day", async () => {
    const store = await openStore(redis);
    await store.saveIfNewer(driver("driver-1"));
    const moved = driver("driver-1", { lat: 31.951, timestamp: NOW + 1 });
    await store.saveIfNewer(moved);
    expect(redis.setCalls).toBe(0);

    await vi.advanceTimersByTimeAsync(SECOND);

    expect(redis.setCalls).toBe(1);
    expect(redis.saved("driver-1")).toEqual({
      driver: moved,
      trail: [start, { lat: 31.951, lng: 35.91 }],
    });
    expect(redis.expirations.get("fleet:driver:driver-1")).toBe(86_400);
  });

  it("does not save again when nothing changed", async () => {
    const store = await openStore(redis);
    await store.saveIfNewer(driver("driver-1"));
    await vi.advanceTimersByTimeAsync(SECOND);

    expect(await store.saveIfNewer(driver("driver-1", { timestamp: NOW - 1 }))).toBe(false);
    await vi.advanceTimersByTimeAsync(5 * SECOND);

    expect(redis.setCalls).toBe(1);
  });

  it("does not miss a change that arrives while the driver is being saved", async () => {
    const store = await openStore(redis);
    let finishSaving = () => {};
    redis.delay = new Promise((resolve) => (finishSaving = resolve));
    await store.saveIfNewer(driver("driver-1"));
    await vi.advanceTimersByTimeAsync(SECOND);

    await store.saveIfNewer(driver("driver-1", { lat: 31.951, timestamp: NOW + 1 }));
    await vi.advanceTimersByTimeAsync(5 * SECOND);
    expect(redis.setCalls).toBe(1); // still waiting for the first one

    finishSaving();
    await vi.advanceTimersByTimeAsync(SECOND);
    expect(redis.saved("driver-1")).toMatchObject({ driver: { lat: 31.951 } });
  });

  it("saves the last changes when it closes", async () => {
    const store = await RedisDriverStore.load(redis);
    await store.saveIfNewer(driver("driver-1"));

    await store.close();

    expect(redis.saved("driver-1")).toMatchObject({ driver: driver("driver-1") });
    expect(redis.destroyed).toBe(true);
  });
});

describe("after a restart", () => {
  it("continues with the saved drivers and trails", async () => {
    const before = await RedisDriverStore.load(redis);
    await before.saveIfNewer(driver("driver-1"));
    await before.saveIfNewer(driver("driver-1", { lat: 31.951, timestamp: NOW + 1 }));
    await before.saveIfNewer(driver("driver-2"));
    await before.close();

    const after = await openStore(redis);

    expect(await after.getAll()).toEqual(await before.getAll());
    expect(await after.getTrails()).toEqual(await before.getTrails());
    expect(console.log).toHaveBeenLastCalledWith("Loaded 2 drivers from Redis");
    expect(await after.saveIfNewer(driver("driver-1"))).toBe(false); // older than the saved one
  });

  it("skips damaged data and keeps the rest", async () => {
    const before = await RedisDriverStore.load(redis);
    await before.saveIfNewer(driver("driver-1"));
    await before.close();
    redis.values.set("fleet:driver:not-json", "{");
    redis.values.set("fleet:driver:wrong", JSON.stringify({ driver: { driverId: "wrong" } }));

    const after = await openStore(redis);

    expect(await after.getAll()).toEqual([driver("driver-1")]);
    expect(console.warn).toHaveBeenCalledTimes(2);
  });
});

describe("when Redis is away", () => {
  it("keeps working from memory, warns once and saves everything later", async () => {
    const store = await openStore(redis);
    redis.broken = true;

    expect(await store.saveIfNewer(driver("driver-1"))).toBe(true);
    expect(await store.saveIfNewer(driver("driver-2"))).toBe(true);
    await vi.advanceTimersByTimeAsync(5 * SECOND);

    expect(await store.getAll()).toHaveLength(2);
    expect(redis.values.size).toBe(0);
    expect(console.warn).toHaveBeenCalledTimes(1);

    redis.broken = false;
    await vi.advanceTimersByTimeAsync(SECOND);

    expect(redis.saved("driver-1")).toMatchObject({ driver: driver("driver-1") });
    expect(redis.saved("driver-2")).toMatchObject({ driver: driver("driver-2") });
  });

  it("can still close", async () => {
    const store = await RedisDriverStore.load(redis);
    redis.broken = true;
    await store.saveIfNewer(driver("driver-1"));

    await store.close();

    expect(redis.destroyed).toBe(true);
  });
});

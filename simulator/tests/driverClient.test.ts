import { setTimeout as wait } from "node:timers/promises";
import { AUTH_TIMEOUT_CODE, distanceBetween, offsetPoint } from "@fleet/shared";
import { beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { DriverClient, type DriverClientOptions } from "../src/driverClient.js";
import { RoutePath } from "../src/routePath.js";
import { Vehicle } from "../src/vehicle.js";
import { sendMessage, startFakeServer } from "../../backend/tests/helpers/fakeServer.js";
import { startBackend, tokens } from "../../backend/tests/helpers/startBackend.js";

const start = { lat: 31.905, lng: 35.204 };
const road = new RoutePath([start, offsetPoint(start, 1_000, 0), start]);

function startDriver(options: Pick<DriverClientOptions, "url"> & Partial<DriverClientOptions>) {
  const driver = new DriverClient({
    driverId: "driver-1",
    token: tokens.driverToken,
    vehicle: new Vehicle(road, 0),
    onAuthFailed: () => {},
    nextSendDelay: () => 20,
    ...options,
  });
  onTestFinished(() => driver.stop());
  driver.start();
  return driver;
}

beforeEach(() => {
  vi.spyOn(console, "log").mockImplementation(() => {});
});

describe("DriverClient", () => {
  it("sends its location again and again", async () => {
    const backend = await startBackend();
    startDriver({ url: backend.driverUrl });

    const [first] = await vi.waitUntil(async () => {
      const drivers = await backend.getDrivers();
      return drivers.length === 1 && drivers;
    });
    await vi.waitFor(async () => {
      const [latest] = await backend.getDrivers();
      expect(latest!.timestamp).toBeGreaterThan(first!.timestamp);
      expect(latest!.lat).not.toBe(first!.lat);
    });
  });

  it("reports a wrong token once and does not try again", async () => {
    const backend = await startBackend();
    const onAuthFailed = vi.fn();
    startDriver({ url: backend.driverUrl, token: "wrong", onAuthFailed });

    await vi.waitFor(() => expect(onAuthFailed).toHaveBeenCalled());
    await wait(1_500); // longer than the first reconnect delay
    expect(onAuthFailed).toHaveBeenCalledTimes(1);
    expect(await backend.getDrivers()).toEqual([]);
  });

  it("tries again when its token arrived too late", async () => {
    const server = await startFakeServer((socket) => socket.close(AUTH_TIMEOUT_CODE));
    const onAuthFailed = vi.fn();
    startDriver({ url: server.url, onAuthFailed });

    await vi.waitFor(() => expect(server.connections()).toBe(2), 3_000);
    expect(onAuthFailed).not.toHaveBeenCalled();
  });

  it("connects again when the server goes silent without closing", async () => {
    const server = await startFakeServer((socket) => sendMessage(socket, { type: "auth_ok" }));
    startDriver({ url: server.url, maxSilenceMs: 100 });

    await vi.waitFor(() => expect(server.connections()).toBe(2), 3_000);
  });

  it("stays connected while heartbeats arrive", async () => {
    const server = await startFakeServer((socket) => {
      const timer = setInterval(() => sendMessage(socket, { type: "heartbeat" }), 50);
      socket.on("close", () => clearInterval(timer));
    });
    startDriver({ url: server.url, maxSilenceMs: 300 });

    await wait(2_000); // longer than the silence and the first reconnect delay together
    expect(server.connections()).toBe(1);
  });

  it("comes back by itself after the backend restarts", async () => {
    const first = await startBackend();
    startDriver({ url: first.driverUrl });
    await vi.waitFor(async () => expect(await first.getDrivers()).toHaveLength(1));

    await first.close();
    const second = await startBackend({ port: first.port });

    await vi.waitFor(async () => expect(await second.getDrivers()).toHaveLength(1), 4_000);
  });

  it("connects when the backend starts after the driver", async () => {
    const { port, driverUrl, close } = await startBackend();
    await close();
    startDriver({ url: driverUrl });
    await wait(200);

    const backend = await startBackend({ port });
    await vi.waitFor(async () => expect(await backend.getDrivers()).toHaveLength(1), 4_000);
  });

  it("sends nothing without signal but keeps moving, then continues", async () => {
    const backend = await startBackend();
    const vehicle = new Vehicle(road, 0, () => 0.5); // 0.5 means it never stops
    const driver = startDriver({ url: backend.driverUrl, vehicle });
    await vi.waitFor(async () => expect(await backend.getDrivers()).toHaveLength(1));

    driver.loseSignal(600);
    await wait(100); // lets a location that was already on its way arrive
    const [before] = await backend.getDrivers();
    const positionBefore = vehicle.position;
    await wait(200);
    expect(await backend.getDrivers()).toEqual([before]);
    expect(distanceBetween(positionBefore, vehicle.position)).toBeGreaterThan(0.5);

    await vi.waitFor(async () => {
      const [after] = await backend.getDrivers();
      expect(after!.timestamp).toBeGreaterThan(before!.timestamp);
    });
  });
});

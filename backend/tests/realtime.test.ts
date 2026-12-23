import { describe, expect, it } from "vitest";
import { location, startServer } from "./helpers/testServer.js";

describe("REST API", () => {
  it("reports that the server is healthy", async () => {
    const { httpUrl } = await startServer();
    const response = await fetch(`${httpUrl}/health`);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "ok" });
  });

  it("returns [] when there are no drivers, then the current state", async () => {
    const { httpUrl, connect } = await startServer();
    expect(await (await fetch(`${httpUrl}/drivers`)).json()).toEqual([]);

    const dashboard = await connect("/ws/dashboard");
    await dashboard.next();
    const driver = await connect("/ws/driver");
    const sent = location("driver-1");
    driver.send(sent);
    await dashboard.next();

    const drivers = await (await fetch(`${httpUrl}/drivers`)).json();
    expect(drivers).toEqual([{ ...sent, lastSeenAt: expect.any(Number) }]);
  });
});

describe("live updates", () => {
  it("sends each update to every dashboard", async () => {
    const { connect } = await startServer();
    const dashboards = await Promise.all([connect("/ws/dashboard"), connect("/ws/dashboard")]);
    for (const dashboard of dashboards) {
      expect(await dashboard.next()).toMatchObject({ type: "snapshot", drivers: [], trails: [] });
    }

    const driver = await connect("/ws/driver");
    const sent = location("driver-1");
    driver.send(sent);

    for (const dashboard of dashboards) {
      expect(await dashboard.next()).toEqual({
        type: "driver_update",
        serverTime: expect.any(Number),
        driver: { ...sent, lastSeenAt: expect.any(Number) },
      });
    }
  });

  it("sends a new dashboard the snapshot first, then updates", async () => {
    const { connect } = await startServer();
    const early = await connect("/ws/dashboard");
    await early.next();
    const driver = await connect("/ws/driver");
    driver.send(location("driver-1"));
    await early.next();

    const late = await connect("/ws/dashboard");
    expect(await late.next()).toMatchObject({
      type: "snapshot",
      drivers: [{ driverId: "driver-1" }],
    });

    driver.send(location("driver-2"));
    expect(await late.next()).toMatchObject({
      type: "driver_update",
      driver: { driverId: "driver-2" },
    });
  });

  it("sends a new dashboard where the drivers have been", async () => {
    const { connect } = await startServer();
    const early = await connect("/ws/dashboard");
    await early.next();
    const driver = await connect("/ws/driver");
    const now = Date.now();
    driver.send(location("driver-1", { lat: 31.95, timestamp: now }));
    driver.send(location("driver-1", { lat: 31.951, timestamp: now + 1 }));
    await early.next();
    await early.next();

    const late = await connect("/ws/dashboard");
    expect(await late.next()).toMatchObject({
      type: "snapshot",
      trails: [{ driverId: "driver-1", points: [{ lat: 31.95 }, { lat: 31.951 }] }],
    });
  });

  it("does not broadcast old, duplicate or invalid locations", async () => {
    const { connect } = await startServer();
    const dashboard = await connect("/ws/dashboard");
    await dashboard.next();
    const driver = await connect("/ws/driver");
    const now = Date.now();

    driver.send(location("driver-1", { timestamp: now }));
    driver.send(location("driver-1", { timestamp: now }));
    driver.send(location("driver-1", { timestamp: now - 1 }));
    driver.send(location("driver-1", { lat: 200, timestamp: now + 1 }));
    driver.send(location("driver-1", { timestamp: now + 2 }));

    // The second update received is the last one sent, so nothing came between.
    expect(await dashboard.next()).toMatchObject({ driver: { timestamp: now } });
    expect(await dashboard.next()).toMatchObject({ driver: { timestamp: now + 2 } });
  });
});

describe("bad messages", () => {
  it("answers with an error and keeps the connection working", async () => {
    const { connect } = await startServer();
    const dashboard = await connect("/ws/dashboard");
    await dashboard.next();
    const driver = await connect("/ws/driver");

    driver.socket.send("{not json");
    expect(await driver.next()).toMatchObject({ type: "error", code: "INVALID_JSON" });

    driver.send(location("driver-1", { lat: 200 }));
    expect(await driver.next()).toMatchObject({
      type: "error",
      code: "INVALID_MESSAGE",
      message: expect.stringContaining("lat"),
    });

    driver.send(location("driver-1"));
    expect(await dashboard.next()).toMatchObject({ type: "driver_update" });
  });

  it("does not let a dashboard send locations", async () => {
    const { httpUrl, connect } = await startServer();
    const dashboard = await connect("/ws/dashboard");
    await dashboard.next();

    dashboard.send(location("fake"));

    expect(await dashboard.next()).toMatchObject({ type: "error", code: "INVALID_MESSAGE" });
    expect(await (await fetch(`${httpUrl}/drivers`)).json()).toEqual([]);
  });
});

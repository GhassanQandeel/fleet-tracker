import { once } from "node:events";
import { connect } from "node:net";
import { describe, expect, it, vi } from "vitest";
import { location, startServer } from "./helpers/testServer.js";

describe("connections", () => {
  it("keeps updating other dashboards when one disconnects", async () => {
    const { connectDriver, connectDashboard } = await startServer();
    const leaving = await connectDashboard();
    const staying = await connectDashboard();
    await staying.next();
    const driver = await connectDriver();

    leaving.socket.terminate();
    await leaving.closed;
    driver.send(location("driver-1"));

    expect(await staying.next()).toMatchObject({ type: "driver_update" });
  });

  it("keeps a driver's last location after it disconnects", async () => {
    const { connectDriver, connectDashboard, getDrivers } = await startServer();
    const dashboard = await connectDashboard();
    await dashboard.next();
    const driver = await connectDriver();
    driver.send(location("driver-1"));
    await dashboard.next();

    driver.socket.close();
    await driver.closed;

    expect(await getDrivers()).toMatchObject([{ driverId: "driver-1" }]);
  });

  it("sends a heartbeat to dashboards and drivers", async () => {
    const { connectDriver, connectDashboard } = await startServer({ heartbeatMs: 50 });
    const dashboard = await connectDashboard();
    const driver = await connectDriver();

    expect(await dashboard.next()).toMatchObject({ type: "snapshot" });
    expect(await dashboard.next()).toEqual({ type: "heartbeat" });
    expect(await driver.next()).toEqual({ type: "heartbeat" });
  });

  it("drops a client that stops answering pings and keeps the others", async () => {
    const { connectDriver, connectDashboard } = await startServer({ heartbeatMs: 50 });
    const healthy = await connectDashboard();
    const dead = await connectDriver({ autoPong: false });

    // 1006 means the connection ended without a normal close
    expect(await dead.closed).toBe(1006);
    expect(healthy.socket.readyState).toBe(healthy.socket.OPEN);
  });

  it("drops a client that never reads its messages", async () => {
    const { connectDriver, httpUrl } = await startServer();
    const client = await connectDriver();
    client.socket.pause();
    // Every bad message gets an answer, together about 30 MB.
    for (let i = 0; i < 100_000; i++) client.send({});
    await vi.waitUntil(() => client.socket.bufferedAmount === 0, 10_000);

    client.socket.resume();
    expect(await client.closed).toBe(1006);
    expect((await fetch(`${httpUrl}/health`)).status).toBe(200);
  }, 15_000);

  it("closes an oversized message with 1009 and keeps running", async () => {
    const { httpUrl, connectDriver } = await startServer();
    const client = await connectDriver();
    client.send({ padding: "x".repeat(20 * 1024) });

    expect(await client.closed).toBe(1009);
    expect((await fetch(`${httpUrl}/health`)).status).toBe(200);
  });

  it.each(["/ws/unknown", "/", "//"])("refuses a WebSocket on %s", async (path) => {
    const { httpUrl, connect } = await startServer();

    await expect(connect(path)).rejects.toThrow("404");
    expect((await fetch(`${httpUrl}/health`)).status).toBe(200);
  });

  it("shuts down although a client connected and never sent anything", async () => {
    const { server, httpUrl } = await startServer();
    const silent = connect(Number(new URL(httpUrl).port), "127.0.0.1");
    await once(silent, "connect");

    await server.close();

    expect(server.httpServer.listening).toBe(false);
  });

  it("closes clients with 1001 when the server shuts down", async () => {
    const { server, connectDashboard } = await startServer();
    const client = await connectDashboard();

    await server.close();

    expect(await client.closed).toBe(1001);
  });
});

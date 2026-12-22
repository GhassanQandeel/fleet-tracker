import { describe, expect, it } from "vitest";
import { location, startServer } from "./helpers/testServer.js";

describe("connections", () => {
  it("keeps updating other dashboards when one disconnects", async () => {
    const { connect } = await startServer();
    const leaving = await connect("/ws/dashboard");
    const staying = await connect("/ws/dashboard");
    await staying.next();
    const driver = await connect("/ws/driver");

    leaving.socket.terminate();
    await leaving.closed;
    driver.send(location("driver-1"));

    expect(await staying.next()).toMatchObject({ type: "driver_update" });
  });

  it("keeps a driver's last location after it disconnects", async () => {
    const { httpUrl, connect } = await startServer();
    const dashboard = await connect("/ws/dashboard");
    await dashboard.next();
    const driver = await connect("/ws/driver");
    driver.send(location("driver-1"));
    await dashboard.next();

    driver.socket.close();
    await driver.closed;

    expect(await (await fetch(`${httpUrl}/drivers`)).json()).toMatchObject([
      { driverId: "driver-1" },
    ]);
  });

  it("drops a client that stops answering pings and keeps the others", async () => {
    const { connect } = await startServer({ heartbeatMs: 100 });
    const healthy = await connect("/ws/dashboard");
    const dead = await connect("/ws/driver", { autoPong: false });

    // 1006 means the connection ended without a normal close
    expect(await dead.closed).toBe(1006);
    expect(healthy.socket.readyState).toBe(healthy.socket.OPEN);
  });

  it("closes an oversized message with 1009 and keeps running", async () => {
    const { httpUrl, connect } = await startServer();
    const client = await connect("/ws/driver");
    client.send({ padding: "x".repeat(20 * 1024) });

    expect(await client.closed).toBe(1009);
    expect((await fetch(`${httpUrl}/health`)).status).toBe(200);
  });

  it.each(["/ws/unknown", "/", "//"])("refuses a WebSocket on %s", async (path) => {
    const { httpUrl, connect } = await startServer();

    await expect(connect(path)).rejects.toThrow("404");
    expect((await fetch(`${httpUrl}/health`)).status).toBe(200);
  });

  it("closes clients with 1001 when the server shuts down", async () => {
    const { server, connect } = await startServer();
    const client = await connect("/ws/dashboard");

    await server.close();

    expect(await client.closed).toBe(1001);
  });
});

import { describe, expect, it } from "vitest";
import { tokens } from "./helpers/startBackend.js";
import { bearer, location, startServer } from "./helpers/testServer.js";

describe("tokens for the WebSockets", () => {
  it("lets clients in with the correct token", async () => {
    const { connect } = await startServer();
    const dashboard = await connect("/ws/dashboard");
    dashboard.send({ type: "auth", token: tokens.dashboardToken });
    expect(await dashboard.next()).toEqual({ type: "auth_ok" });
    expect(await dashboard.next()).toMatchObject({ type: "snapshot" });

    const driver = await connect("/ws/driver");
    driver.send({ type: "auth", token: tokens.driverToken });
    expect(await driver.next()).toEqual({ type: "auth_ok" });
    driver.send(location("driver-1"));
    expect(await dashboard.next()).toMatchObject({ type: "driver_update" });
  });

  it.each([
    ["a wrong token", "/ws/driver", { type: "auth", token: "wrong" }],
    ["an empty token", "/ws/driver", { type: "auth", token: "" }],
    ["the dashboard token as a driver", "/ws/driver", { type: "auth", token: tokens.dashboardToken }],
    ["a location before auth", "/ws/driver", location("driver-1")],
    ["a wrong dashboard token", "/ws/dashboard", { type: "auth", token: "wrong" }],
  ])("closes with 4001 for %s", async (_name, path, message) => {
    const { connect, getDrivers } = await startServer();
    const client = await connect(path);
    client.send(message);

    expect(await client.closed).toBe(4001);
    expect(await getDrivers()).toEqual([]);
  });

  it("ignores a correct token after a wrong one", async () => {
    const { connect, getDrivers } = await startServer();
    const client = await connect("/ws/driver");
    client.send({ type: "auth", token: "wrong" });
    client.send({ type: "auth", token: tokens.driverToken });
    client.send(location("driver-1"));

    expect(await client.closed).toBe(4001);
    expect(await getDrivers()).toEqual([]);
  });

  it("closes with 4001 when no auth message arrives in time", async () => {
    const { connect } = await startServer({ authTimeoutMs: 50 });
    const client = await connect("/ws/dashboard");

    expect(await client.closed).toBe(4001);
  });

  it("does not close an authenticated client after the auth timeout", async () => {
    const { connectDriver } = await startServer({ authTimeoutMs: 100 });
    const driver = await connectDriver();

    await new Promise((resolve) => setTimeout(resolve, 250));
    expect(driver.socket.readyState).toBe(driver.socket.OPEN);
  });

  it("sends nothing to a dashboard before it authenticates", async () => {
    const { connect, connectDriver, connectDashboard } = await startServer();
    const allowed = await connectDashboard();
    await allowed.next();
    const waiting = await connect("/ws/dashboard");
    const driver = await connectDriver();
    driver.send(location("driver-1"));
    await allowed.next();

    waiting.send({ type: "auth", token: tokens.dashboardToken });
    expect(await waiting.next()).toEqual({ type: "auth_ok" });
  });
});

describe("token for the REST API", () => {
  it("returns the drivers for the dashboard token", async () => {
    const { httpUrl } = await startServer();
    const response = await fetch(`${httpUrl}/drivers`, bearer(tokens.dashboardToken));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual([]);
  });

  it.each([
    ["no token", {}],
    ["an empty token", bearer("")],
    ["a wrong token", bearer("wrong")],
    ["the driver token", bearer(tokens.driverToken)],
    ["the token without Bearer", { headers: { Authorization: tokens.dashboardToken } }],
  ])("does not return the drivers for %s", async (_name, request) => {
    const { httpUrl } = await startServer();
    const response = await fetch(`${httpUrl}/drivers`, request);

    expect(response.status).toBe(401);
    expect(response.headers.get("WWW-Authenticate")).toBe("Bearer");
    expect(await response.json()).toEqual({ error: "Wrong or missing token" });
  });

  it("needs no token for the health check", async () => {
    const { httpUrl } = await startServer();

    expect((await fetch(`${httpUrl}/health`)).status).toBe(200);
  });
});

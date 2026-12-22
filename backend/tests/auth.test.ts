import { describe, expect, it } from "vitest";
import { location, startServer } from "./helpers/testServer.js";

const tokens = { driverToken: "driver-secret", dashboardToken: "dashboard-secret" };

describe("with authentication on", () => {
  it("lets clients in with the correct token", async () => {
    const { connect } = await startServer(tokens);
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
    ["the dashboard token as a driver", "/ws/driver", { type: "auth", token: "dashboard-secret" }],
    ["a location before auth", "/ws/driver", location("driver-1")],
    ["a wrong dashboard token", "/ws/dashboard", { type: "auth", token: "wrong" }],
  ])("closes with 4001 for %s", async (_name, path, message) => {
    const { httpUrl, connect } = await startServer(tokens);
    const client = await connect(path);
    client.send(message);

    expect(await client.closed).toBe(4001);
    expect(await (await fetch(`${httpUrl}/drivers`)).json()).toEqual([]);
  });

  it("closes with 4001 when no auth message arrives in time", async () => {
    const { connect } = await startServer({ ...tokens, authTimeoutMs: 50 });
    const client = await connect("/ws/dashboard");

    expect(await client.closed).toBe(4001);
  });

  it("does not close an authenticated client after the auth timeout", async () => {
    const { connect } = await startServer({ ...tokens, authTimeoutMs: 100 });
    const driver = await connect("/ws/driver");
    driver.send({ type: "auth", token: tokens.driverToken });
    await driver.next();

    await new Promise((resolve) => setTimeout(resolve, 250));
    expect(driver.socket.readyState).toBe(driver.socket.OPEN);
  });

  it("sends nothing to a dashboard before it authenticates", async () => {
    const { connect } = await startServer({ ...tokens, driverToken: "" });
    const allowed = await connect("/ws/dashboard");
    allowed.send({ type: "auth", token: tokens.dashboardToken });
    await allowed.next();
    await allowed.next();
    const waiting = await connect("/ws/dashboard");
    const driver = await connect("/ws/driver");
    driver.send(location("driver-1"));
    await allowed.next();

    waiting.send({ type: "auth", token: tokens.dashboardToken });
    expect(await waiting.next()).toEqual({ type: "auth_ok" });
  });
});

describe("with authentication off", () => {
  it("still answers an auth message with auth_ok", async () => {
    const { connect } = await startServer();
    const driver = await connect("/ws/driver");
    driver.send({ type: "auth", token: "anything" });

    expect(await driver.next()).toEqual({ type: "auth_ok" });
  });
});

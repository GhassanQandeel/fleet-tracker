import { setTimeout as wait } from "node:timers/promises";
import { AUTH_TIMEOUT_CODE, type ServerMessage } from "@fleet/shared";
import { describe, expect, it, onTestFinished, vi } from "vitest";
import { sendMessage, startFakeServer } from "../../backend/tests/helpers/fakeServer.js";
import { startBackend, tokens } from "../../backend/tests/helpers/startBackend.js";
import { openFleetSocket, type FleetSocketOptions } from "../src/hooks/fleetSocket";

function openDashboard(url: string, changes: Partial<FleetSocketOptions> = {}) {
  const messages: ServerMessage[] = [];
  const onLost = vi.fn();
  const onRefused = vi.fn();
  const stop = openFleetSocket({
    url,
    token: tokens.dashboardToken,
    onMessage: (message) => messages.push(message),
    onLost,
    onRefused,
    ...changes,
  });
  onTestFinished(stop);

  const received = (type: ServerMessage["type"]) =>
    messages.filter((message) => message.type === type);
  return { received, onLost, onRefused, stop };
}

async function sendLocation(driverUrl: string, driverId: string) {
  const socket = new WebSocket(driverUrl);
  onTestFinished(() => socket.close());
  await new Promise((resolve) => (socket.onopen = resolve));
  socket.send(JSON.stringify({ type: "auth", token: tokens.driverToken }));
  socket.send(JSON.stringify({ driverId, lat: 31.9, lng: 35.2, timestamp: Date.now() }));
}

describe("openFleetSocket", () => {
  it("receives the snapshot, then live updates", async () => {
    const backend = await startBackend();
    const dashboard = openDashboard(backend.dashboardUrl);
    await vi.waitFor(() => expect(dashboard.received("snapshot")).toHaveLength(1));

    await sendLocation(backend.driverUrl, "driver-1");

    await vi.waitFor(() =>
      expect(dashboard.received("driver_update")).toMatchObject([
        { driver: { driverId: "driver-1" } },
      ]),
    );
  });

  it("reports a wrong token once and does not try again", async () => {
    const backend = await startBackend();
    const dashboard = openDashboard(backend.dashboardUrl, { token: "wrong" });

    await vi.waitFor(() => expect(dashboard.onRefused).toHaveBeenCalled());
    await wait(1_500); // longer than the first reconnect delay
    expect(dashboard.onRefused).toHaveBeenCalledTimes(1);
    expect(dashboard.onLost).not.toHaveBeenCalled();
  });

  it("tries again when its token arrived too late", async () => {
    const server = await startFakeServer((socket) => socket.close(AUTH_TIMEOUT_CODE));
    const dashboard = openDashboard(server.url);

    await vi.waitFor(() => expect(server.connections()).toBe(2), 3_000);
    expect(dashboard.onLost).toHaveBeenCalled();
    expect(dashboard.onRefused).not.toHaveBeenCalled();
  });

  it("connects again when the server goes silent without closing", async () => {
    const server = await startFakeServer((socket) => sendMessage(socket, { type: "auth_ok" }));
    const dashboard = openDashboard(server.url, { maxSilenceMs: 100 });

    await vi.waitFor(() => expect(server.connections()).toBe(2), 3_000);
    expect(dashboard.onLost).toHaveBeenCalled();
  });

  it("stays connected while heartbeats arrive", async () => {
    const server = await startFakeServer((socket) => {
      const timer = setInterval(() => sendMessage(socket, { type: "heartbeat" }), 50);
      socket.on("close", () => clearInterval(timer));
    });
    const dashboard = openDashboard(server.url, { maxSilenceMs: 300 });

    await wait(2_000); // longer than the silence and the first reconnect delay together
    expect(server.connections()).toBe(1);
    expect(dashboard.onLost).not.toHaveBeenCalled();
  });

  it("reconnects after the backend restarts and gets a new snapshot", async () => {
    const first = await startBackend();
    const dashboard = openDashboard(first.dashboardUrl);
    await vi.waitFor(() => expect(dashboard.received("snapshot")).toHaveLength(1));

    await first.close();
    await vi.waitFor(() => expect(dashboard.onLost).toHaveBeenCalled());
    await startBackend({ port: first.port });

    await vi.waitFor(() => expect(dashboard.received("snapshot")).toHaveLength(2), 4_000);
  });

  it("opens no connection when it is stopped at once", async () => {
    const WebSocketSpy = vi.spyOn(globalThis, "WebSocket");
    onTestFinished(() => WebSocketSpy.mockRestore());

    openDashboard("ws://127.0.0.1:1/ws/dashboard").stop();
    await wait(50);

    expect(WebSocketSpy).not.toHaveBeenCalled();
  });

  it("does not reconnect after it was stopped", async () => {
    const backend = await startBackend();
    const dashboard = openDashboard(backend.dashboardUrl);
    await vi.waitFor(() => expect(dashboard.received("snapshot")).toHaveLength(1));

    dashboard.stop();
    await wait(1_500);
    expect(dashboard.onLost).not.toHaveBeenCalled();
    expect(dashboard.received("snapshot")).toHaveLength(1);
  });
});

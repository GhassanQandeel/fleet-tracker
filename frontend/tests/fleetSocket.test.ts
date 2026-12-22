import { setTimeout as wait } from "node:timers/promises";
import type { ServerMessage } from "@fleet/shared";
import { describe, expect, it, onTestFinished, vi } from "vitest";
import { startBackend } from "../../backend/tests/helpers/startBackend.js";
import { openFleetSocket } from "../src/hooks/fleetSocket";

function openDashboard(url: string, token = "") {
  const messages: ServerMessage[] = [];
  const onLost = vi.fn();
  const onRefused = vi.fn();
  const stop = openFleetSocket({
    url,
    token,
    onMessage: (message) => messages.push(message),
    onLost,
    onRefused,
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

  it("connects with the correct token", async () => {
    const backend = await startBackend({ dashboardToken: "secret" });
    const dashboard = openDashboard(backend.dashboardUrl, "secret");

    await vi.waitFor(() => expect(dashboard.received("snapshot")).toHaveLength(1));
  });

  it("reports a wrong token once and does not try again", async () => {
    const backend = await startBackend({ dashboardToken: "secret" });
    const dashboard = openDashboard(backend.dashboardUrl, "wrong");

    await vi.waitFor(() => expect(dashboard.onRefused).toHaveBeenCalled());
    await wait(1_500); // longer than the first reconnect delay
    expect(dashboard.onRefused).toHaveBeenCalledTimes(1);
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

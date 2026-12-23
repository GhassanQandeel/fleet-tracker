import type { DriverState, DriverTrail, ServerMessage } from "@fleet/shared";
import { describe, expect, it } from "vitest";
import { fleetReducer, initialFleetState, type FleetState } from "../src/state/fleetReducer";

const NOW = 1_800_000_000_000;

function driver(driverId: string, changes: Partial<DriverState> = {}): DriverState {
  return { driverId, lat: 31.9, lng: 35.2, timestamp: NOW, lastSeenAt: NOW, ...changes };
}

function receive(state: FleetState, message: ServerMessage, receivedAt = NOW): FleetState {
  return fleetReducer(state, { type: "message_received", message, receivedAt });
}

function snapshot(
  drivers: DriverState[],
  { serverTime = NOW, trails = [] as DriverTrail[] } = {},
): ServerMessage {
  return { type: "snapshot", serverTime, drivers, trails };
}

describe("fleetReducer", () => {
  it("goes live with the snapshot", () => {
    const state = receive(initialFleetState, snapshot([driver("driver-1"), driver("driver-2")]));

    expect(state.connection).toBe("live");
    expect([...state.drivers.keys()]).toEqual(["driver-1", "driver-2"]);
  });

  it("adds new drivers and moves known ones", () => {
    const start = receive(initialFleetState, snapshot([driver("driver-1")]));
    const moved = driver("driver-1", { lat: 31.95 });
    const added = driver("driver-2");

    let state = receive(start, { type: "driver_update", serverTime: NOW, driver: moved });
    state = receive(state, { type: "driver_update", serverTime: NOW, driver: added });

    expect([...state.drivers.values()]).toEqual([moved, added]);
    expect(start.drivers.size).toBe(1); // React needs the old state unchanged
  });

  it("keeps the drivers while reconnecting, then trusts the new snapshot", () => {
    const start = receive(initialFleetState, snapshot([driver("driver-1"), driver("driver-2")]));

    const lost = fleetReducer(start, { type: "connection_lost" });
    expect(lost.connection).toBe("reconnecting");
    expect(lost.drivers.size).toBe(2);

    const back = receive(lost, snapshot([driver("driver-2")]));
    expect(back.connection).toBe("live");
    expect([...back.drivers.keys()]).toEqual(["driver-2"]);
  });

  it("continues the trails from the snapshot with every update", () => {
    const seen = { lat: 31.9, lng: 35.2 };
    const start = receive(
      initialFleetState,
      snapshot([driver("driver-1", seen)], { trails: [{ driverId: "driver-1", points: [seen] }] }),
    );

    const moved = driver("driver-1", { lat: 31.901 });
    const added = driver("driver-2");
    let state = receive(start, { type: "driver_update", serverTime: NOW, driver: moved });
    state = receive(state, { type: "driver_update", serverTime: NOW, driver: added });

    expect(state.trails.get("driver-1")).toEqual([seen, { lat: 31.901, lng: 35.2 }]);
    expect(state.trails.get("driver-2")).toEqual([{ lat: 31.9, lng: 35.2 }]);
  });

  it("keeps the trails while reconnecting, then trusts the new snapshot", () => {
    const oldTrail = { driverId: "driver-1", points: [{ lat: 31.9, lng: 35.2 }] };
    const newTrail = { driverId: "driver-1", points: [{ lat: 31.8, lng: 35.1 }] };
    const start = receive(initialFleetState, snapshot([], { trails: [oldTrail] }));

    const lost = fleetReducer(start, { type: "connection_lost" });
    expect(lost.trails.get("driver-1")).toEqual(oldTrail.points);

    const back = receive(lost, snapshot([], { trails: [newTrail] }));
    expect(back.trails.get("driver-1")).toEqual(newTrail.points);
  });

  it("measures how wrong this computer's clock is", () => {
    const fiveMinutes = 300_000;
    const state = receive(initialFleetState, snapshot([]), NOW - fiveMinutes);

    expect(state.clockOffset).toBe(fiveMinutes);
  });

  it("shows when the token was refused", () => {
    const state = fleetReducer(initialFleetState, { type: "access_refused" });
    expect(state.connection).toBe("refused");
  });

  it("ignores messages that do not change the drivers", () => {
    expect(receive(initialFleetState, { type: "auth_ok" })).toBe(initialFleetState);
  });
});

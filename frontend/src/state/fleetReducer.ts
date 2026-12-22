import type { DriverState, ServerMessage } from "@fleet/shared";

export type ConnectionStatus = "connecting" | "live" | "reconnecting" | "refused";

export interface FleetState {
  connection: ConnectionStatus;
  drivers: ReadonlyMap<string, DriverState>;
  /** Server time minus this computer's time, because this clock may be wrong. */
  clockOffset: number;
}

export type FleetAction =
  | { type: "message_received"; message: ServerMessage; receivedAt: number }
  | { type: "connection_lost" }
  | { type: "access_refused" };

export const initialFleetState: FleetState = {
  connection: "connecting",
  drivers: new Map(),
  clockOffset: 0,
};

export function fleetReducer(state: FleetState, action: FleetAction): FleetState {
  switch (action.type) {
    case "message_received":
      return applyMessage(state, action.message, action.receivedAt);
    case "connection_lost":
      // Drivers are kept, so the map still shows their last known positions.
      return { ...state, connection: "reconnecting" };
    case "access_refused":
      return { ...state, connection: "refused" };
  }
}

function applyMessage(state: FleetState, message: ServerMessage, receivedAt: number): FleetState {
  switch (message.type) {
    case "snapshot":
      return {
        connection: "live",
        drivers: new Map(message.drivers.map((driver) => [driver.driverId, driver])),
        clockOffset: message.serverTime - receivedAt,
      };
    case "driver_update":
      return {
        ...state,
        drivers: new Map(state.drivers).set(message.driver.driverId, message.driver),
        clockOffset: message.serverTime - receivedAt,
      };
    default:
      return state;
  }
}

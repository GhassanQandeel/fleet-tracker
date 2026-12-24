import { DEFAULT_DASHBOARD_TOKEN } from "@fleet/shared";
import { useEffect, useReducer } from "react";
import { fleetReducer, initialFleetState, type FleetState } from "../state/fleetReducer";
import { openFleetSocket } from "./fleetSocket";

/** The live state of all drivers. It changes with every message from the backend. */
export function useFleet(): FleetState {
  const [state, dispatch] = useReducer(fleetReducer, initialFleetState);

  useEffect(
    () =>
      openFleetSocket({
        url: dashboardUrl(),
        token: import.meta.env.DASHBOARD_TOKEN || DEFAULT_DASHBOARD_TOKEN,
        onMessage: (message) =>
          dispatch({ type: "message_received", message, receivedAt: Date.now() }),
        onLost: () => dispatch({ type: "connection_lost" }),
        onRefused: () => dispatch({ type: "access_refused" }),
      }),
    [],
  );

  return state;
}

function dashboardUrl(): string {
  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${protocol}//${window.location.host}/ws/dashboard`;
}

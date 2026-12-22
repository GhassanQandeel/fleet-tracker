import type { WebSocket } from "ws";
import { applyLocation } from "../domain/applyLocation.js";
import type { DriverStore } from "../store/driverStore.js";
import type { DashboardHub } from "./dashboardHub.js";
import { send } from "./send.js";

/** Applies one driver message and tells every dashboard if it was accepted. */
export async function handleDriverMessage(
  socket: WebSocket,
  message: unknown,
  store: DriverStore,
  hub: DashboardHub,
): Promise<void> {
  const now = Date.now();
  const result = await applyLocation(store, message, now);

  if (result.status === "accepted") {
    hub.broadcast({ type: "driver_update", serverTime: now, driver: result.driver });
  } else if (result.status === "invalid") {
    send(socket, { type: "error", code: "INVALID_MESSAGE", message: result.reason });
  }
}

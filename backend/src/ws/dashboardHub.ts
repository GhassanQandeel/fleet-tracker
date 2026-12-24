import type { ServerMessage } from "@fleet/shared";
import { WebSocket } from "ws";
import type { DriverStore } from "../store/driverStore.js";
import { send, sendText } from "./send.js";

/** Keeps the connected dashboards and sends them updates. */
export class DashboardHub {
  private readonly dashboards = new Set<WebSocket>();

  constructor(private readonly store: DriverStore) {}

  /** Sends the snapshot first, then starts sending live updates. */
  async add(socket: WebSocket): Promise<void> {
    const [drivers, trails] = await Promise.all([this.store.getAll(), this.store.getTrails()]);
    if (socket.readyState !== WebSocket.OPEN) return;

    send(socket, { type: "snapshot", serverTime: Date.now(), drivers, trails });
    this.dashboards.add(socket);
    socket.on("close", () => this.dashboards.delete(socket));
  }

  broadcast(message: ServerMessage): void {
    const text = JSON.stringify(message);
    for (const socket of this.dashboards) sendText(socket, text);
  }
}

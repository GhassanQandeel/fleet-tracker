import type { WebSocket } from "ws";
import { send } from "./send.js";

const MAX_MISSED_PINGS = 3;

/**
 * Finds dead connections, for both sides. The backend pings the client and drops
 * it after three pings without an answer. The client also gets a message, because
 * a web page cannot see pings. When the messages stop, the client connects again.
 */
export function startHeartbeat(socket: WebSocket, intervalMs: number): void {
  let missedPings = 0;
  socket.on("pong", () => (missedPings = 0));

  const timer = setInterval(() => {
    if (missedPings === MAX_MISSED_PINGS) {
      socket.terminate();
      return;
    }
    missedPings += 1;
    socket.ping();
    send(socket, { type: "heartbeat" });
  }, intervalMs);
  socket.on("close", () => clearInterval(timer));
}

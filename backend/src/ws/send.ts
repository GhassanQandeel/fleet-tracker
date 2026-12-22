import type { ServerMessage } from "@fleet/shared";
import type { WebSocket } from "ws";

export function send(socket: WebSocket, message: ServerMessage): void {
  socket.send(JSON.stringify(message));
}

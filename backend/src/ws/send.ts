import type { ServerMessage } from "@fleet/shared";
import type { WebSocket } from "ws";

const MAX_UNREAD_BYTES = 10 * 1024 * 1024;

export function send(socket: WebSocket, message: ServerMessage): void {
  sendText(socket, JSON.stringify(message));
}

/**
 * Messages wait in memory until the client reads them. A client that does not
 * read is dropped, because otherwise it could use up all the memory.
 */
export function sendText(socket: WebSocket, text: string): void {
  if (socket.bufferedAmount > MAX_UNREAD_BYTES) socket.terminate();
  else socket.send(text);
}

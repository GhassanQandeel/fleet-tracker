import type { AddressInfo } from "node:net";
import type { ServerMessage } from "@fleet/shared";
import { onTestFinished } from "vitest";
import { WebSocketServer, type WebSocket } from "ws";

/** Sends one message, already as the JSON text that clients expect. */
export function sendMessage(socket: WebSocket, message: ServerMessage): void {
  socket.send(JSON.stringify(message));
}

/**
 * Behaves as the test says, for problems that the real backend does not cause on
 * purpose. `onConnection` also gets the number of the connection, starting at 1.
 */
export async function startFakeServer(onConnection: (socket: WebSocket, count: number) => void) {
  const server = new WebSocketServer({ port: 0, host: "127.0.0.1" });
  let connections = 0;
  server.on("connection", (socket) => onConnection(socket, ++connections));
  await new Promise((resolve) => server.once("listening", resolve));

  onTestFinished(() => {
    for (const socket of server.clients) socket.terminate();
    server.close();
  });
  const { port } = server.address() as AddressInfo;
  return { url: `ws://127.0.0.1:${port}`, connections: () => connections };
}

import type { WebSocket, WebSocketServer } from "ws";

/**
 * Pings every client on an interval and drops those that did not answer the
 * previous ping. Without this, a client that lost its network without closing
 * the connection would stay connected for a long time.
 */
export function startHeartbeat(server: WebSocketServer, intervalMs: number): void {
  const alive = new WeakSet<WebSocket>();

  server.on("connection", (socket) => {
    alive.add(socket);
    socket.on("pong", () => alive.add(socket));
  });

  const timer = setInterval(() => {
    for (const socket of server.clients) {
      if (!alive.has(socket)) {
        socket.terminate();
        continue;
      }
      alive.delete(socket);
      socket.ping();
    }
  }, intervalMs);

  server.on("close", () => clearInterval(timer));
}

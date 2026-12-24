import { createServer, type Server } from "node:http";
import { WebSocketServer, type WebSocket } from "ws";
import type { Config } from "./config.js";
import { createHttpApp } from "./http/routes.js";
import type { DriverStore } from "./store/driverStore.js";
import { DashboardHub } from "./ws/dashboardHub.js";
import { handleDriverMessage } from "./ws/driverHandler.js";
import { startHeartbeat } from "./ws/heartbeat.js";
import { send } from "./ws/send.js";
import { startSession } from "./ws/session.js";

const MAX_MESSAGE_BYTES = 16 * 1024;
const GOING_AWAY_CODE = 1001;
const CLOSE_GRACE_MS = 2_000;

export interface FleetServerOptions extends Pick<Config, "driverToken" | "dashboardToken"> {
  store: DriverStore;
  authTimeoutMs?: number;
  heartbeatMs?: number;
}

export interface FleetServer {
  httpServer: Server;
  close(): Promise<void>;
}

/** Connects the REST API and both WebSocket endpoints to one HTTP server. */
export function createFleetServer(options: FleetServerOptions): FleetServer {
  const { store, driverToken, dashboardToken, authTimeoutMs = 5_000, heartbeatMs = 15_000 } = options;

  const hub = new DashboardHub(store);
  const httpServer = createServer(createHttpApp(store, dashboardToken));
  const wsServer = new WebSocketServer({ noServer: true, maxPayload: MAX_MESSAGE_BYTES });
  startHeartbeat(wsServer, heartbeatMs);

  const endpoints = new Map<string, (socket: WebSocket) => void>([
    [
      "/ws/driver",
      (socket) =>
        startSession(socket, {
          token: driverToken,
          authTimeoutMs,
          onMessage: (message) => {
            handleDriverMessage(socket, message, store, hub).catch(logError);
          },
        }),
    ],
    [
      "/ws/dashboard",
      (socket) =>
        startSession(socket, {
          token: dashboardToken,
          authTimeoutMs,
          onReady: () => {
            hub.add(socket).catch(logError);
          },
          onMessage: () =>
            send(socket, {
              type: "error",
              code: "INVALID_MESSAGE",
              message: "Dashboards can only send an auth message",
            }),
        }),
    ],
  ]);

  httpServer.on("upgrade", (request, tcpSocket, head) => {
    const path = request.url?.split("?")[0] ?? "";
    const startEndpoint = endpoints.get(path);

    if (!startEndpoint) {
      tcpSocket.on("error", () => tcpSocket.destroy());
      tcpSocket.end("HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n");
      return;
    }

    wsServer.handleUpgrade(request, tcpSocket, head, (socket) => {
      // Without an error listener, one bad client would crash the process.
      socket.on("error", (error) => console.warn(`${path}: ${error.message}`));
      wsServer.emit("connection", socket, request);
      startEndpoint(socket);
    });
  });

  function close(): Promise<void> {
    return new Promise((resolve) => {
      const forceClose = setTimeout(() => {
        for (const socket of wsServer.clients) socket.terminate();
      }, CLOSE_GRACE_MS);

      httpServer.close(() => {
        clearTimeout(forceClose);
        resolve();
      });
      for (const socket of wsServer.clients) socket.close(GOING_AWAY_CODE, "Server shutting down");
      wsServer.close();
    });
  }

  return { httpServer, close };
}

function logError(error: unknown): void {
  console.error("Failed to handle a message:", error);
}

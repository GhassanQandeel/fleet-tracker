import { AUTH_FAILED_CODE, AUTH_TIMEOUT_CODE, authMessageSchema, parseJson } from "@fleet/shared";
import type { RawData, WebSocket } from "ws";
import { startHeartbeat } from "./heartbeat.js";
import { send } from "./send.js";

export interface SessionOptions {
  token: string;
  authTimeoutMs: number;
  heartbeatMs: number;
  /** Called once, when the client is allowed in. */
  onReady?: () => void;
  /** Called for each valid JSON message after the client is allowed in. */
  onMessage: (message: unknown) => void;
}

/** Handles what both endpoints share: authentication, heartbeat and JSON parsing. */
export function startSession(socket: WebSocket, options: SessionOptions): void {
  const { token, authTimeoutMs, heartbeatMs, onReady, onMessage } = options;

  let allowed = false;
  const authTimer = setTimeout(() => refuse(AUTH_TIMEOUT_CODE, "No token in time"), authTimeoutMs);
  socket.on("close", () => clearTimeout(authTimer));
  socket.on("message", handleMessage);

  function handleMessage(data: RawData): void {
    const message = parseJson(data.toString());

    if (!allowed) {
      const auth = authMessageSchema.safeParse(message);
      if (!auth.success || auth.data.token !== token) {
        refuse(AUTH_FAILED_CODE, "Wrong or missing token");
        return;
      }
      allowed = true;
      clearTimeout(authTimer);
      send(socket, { type: "auth_ok" });
      startHeartbeat(socket, heartbeatMs);
      onReady?.();
      return;
    }

    if (message === undefined) {
      send(socket, { type: "error", code: "INVALID_JSON", message: "Message is not valid JSON" });
    } else {
      onMessage(message);
    }
  }

  /** Closing takes a moment. Until then, a client must not be able to guess again. */
  function refuse(code: number, reason: string): void {
    socket.off("message", handleMessage);
    socket.close(code, reason);
  }
}

import { AUTH_FAILED_CODE, authMessageSchema, parseJson } from "@fleet/shared";
import type { RawData, WebSocket } from "ws";
import { send } from "./send.js";

export interface SessionOptions {
  token: string;
  authTimeoutMs: number;
  /** Called once, when the client is allowed in. */
  onReady?: () => void;
  /** Called for each valid JSON message after the client is allowed in. */
  onMessage: (message: unknown) => void;
}

/** Handles what both endpoints share: authentication and JSON parsing. */
export function startSession(socket: WebSocket, options: SessionOptions): void {
  const { token, authTimeoutMs, onReady, onMessage } = options;

  let allowed = false;
  const authTimer = setTimeout(refuse, authTimeoutMs);
  socket.on("close", () => clearTimeout(authTimer));
  socket.on("message", handleMessage);

  function handleMessage(data: RawData): void {
    const message = parseJson(data.toString());

    if (!allowed) {
      const auth = authMessageSchema.safeParse(message);
      if (!auth.success || auth.data.token !== token) {
        refuse();
        return;
      }
      allowed = true;
      clearTimeout(authTimer);
      send(socket, { type: "auth_ok" });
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
  function refuse(): void {
    socket.off("message", handleMessage);
    socket.close(AUTH_FAILED_CODE, "Authentication failed");
  }
}

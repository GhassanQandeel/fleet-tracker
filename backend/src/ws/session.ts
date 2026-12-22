import { authMessageSchema } from "@fleet/shared";
import type { WebSocket } from "ws";
import { send } from "./send.js";

const AUTH_FAILED_CODE = 4001;

export interface SessionOptions {
  /** An empty token means authentication is off. */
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
  const reject = () => socket.close(AUTH_FAILED_CODE, "Authentication failed");

  let allowed = token === "";
  const authTimer = allowed ? undefined : setTimeout(reject, authTimeoutMs);
  socket.on("close", () => clearTimeout(authTimer));

  socket.on("message", (data) => {
    const message = parseJson(data.toString());
    const auth = authMessageSchema.safeParse(message);

    if (!allowed) {
      if (!auth.success || auth.data.token !== token) {
        reject();
        return;
      }
      allowed = true;
      clearTimeout(authTimer);
      send(socket, { type: "auth_ok" });
      onReady?.();
      return;
    }

    if (auth.success) {
      send(socket, { type: "auth_ok" });
    } else if (message === undefined) {
      send(socket, { type: "error", code: "INVALID_JSON", message: "Message is not valid JSON" });
    } else {
      onMessage(message);
    }
  });

  if (allowed) onReady?.();
}

/** Returns undefined for invalid JSON. Valid JSON is never undefined. */
function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

import {
  AUTH_FAILED_CODE,
  parseJson,
  reconnectDelay,
  serverMessageSchema,
  type ServerMessage,
} from "@fleet/shared";

export interface FleetSocketOptions {
  url: string;
  token: string;
  onMessage: (message: ServerMessage) => void;
  onLost: () => void;
  onRefused: () => void;
}

/** Stays connected to the backend until the returned function is called. */
export function openFleetSocket(options: FleetSocketOptions): () => void {
  const { url, token, onMessage, onLost, onRefused } = options;
  let socket: WebSocket;
  let retryTimer: ReturnType<typeof setTimeout> | undefined;
  let failedAttempts = 0;
  let stopped = false;

  function connect(): void {
    socket = new WebSocket(url);

    socket.onopen = () => socket.send(JSON.stringify({ type: "auth", token }));

    socket.onmessage = (event) => {
      const { data: message } = serverMessageSchema.safeParse(parseJson(event.data));
      if (stopped || !message) return;
      failedAttempts = 0;
      onMessage(message);
    };

    socket.onclose = (event) => {
      if (stopped) return;
      if (event.code === AUTH_FAILED_CODE) {
        onRefused();
        return;
      }
      onLost();
      retryTimer = setTimeout(connect, reconnectDelay(failedAttempts));
      failedAttempts += 1;
    };
  }

  connect();

  return () => {
    stopped = true;
    clearTimeout(retryTimer);
    socket.close();
  };
}

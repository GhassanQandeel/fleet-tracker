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
  let socket: WebSocket | undefined;
  let connectTimer: ReturnType<typeof setTimeout> | undefined;
  let failedAttempts = 0;
  let stopped = false;

  function connect(): void {
    const newSocket = new WebSocket(url);
    socket = newSocket;

    newSocket.onopen = () => newSocket.send(JSON.stringify({ type: "auth", token }));

    newSocket.onmessage = (event) => {
      const { data: message } = serverMessageSchema.safeParse(parseJson(event.data));
      if (stopped || !message) return;
      failedAttempts = 0;
      onMessage(message);
    };

    newSocket.onclose = (event) => {
      if (stopped) return;
      if (event.code === AUTH_FAILED_CODE) {
        onRefused();
        return;
      }
      onLost();
      connectTimer = setTimeout(connect, reconnectDelay(failedAttempts));
      failedAttempts += 1;
    };
  }

  // In development, React starts, stops and starts again at once. Waiting one
  // moment means the first start never opens a connection.
  connectTimer = setTimeout(connect, 0);

  return () => {
    stopped = true;
    clearTimeout(connectTimer);
    socket?.close();
  };
}

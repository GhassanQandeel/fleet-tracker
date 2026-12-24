import {
  AUTH_FAILED_CODE,
  MAX_SILENCE_MS,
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
  /** Time without any message until it connects again. Tests use a shorter one. */
  maxSilenceMs?: number;
}

/** Stays connected to the backend until the returned function is called. */
export function openFleetSocket(options: FleetSocketOptions): () => void {
  const { url, token, onMessage, onLost, onRefused, maxSilenceMs = MAX_SILENCE_MS } = options;
  let socket: WebSocket | undefined;
  let connectTimer: ReturnType<typeof setTimeout> | undefined;
  let silenceTimer: ReturnType<typeof setTimeout> | undefined;
  let failedAttempts = 0;

  function connect(): void {
    const newSocket = new WebSocket(url);
    socket = newSocket;
    restartSilenceTimer();

    newSocket.onopen = () => newSocket.send(JSON.stringify({ type: "auth", token }));

    newSocket.onmessage = (event) => {
      restartSilenceTimer();
      const { data: message } = serverMessageSchema.safeParse(parseJson(event.data));
      if (!message) return;
      failedAttempts = 0;
      onMessage(message);
    };

    newSocket.onclose = (event) => {
      clearTimeout(silenceTimer);
      if (event.code === AUTH_FAILED_CODE) onRefused();
      else connectAgain();
    };
  }

  function connectAgain(): void {
    onLost();
    connectTimer = setTimeout(connect, reconnectDelay(failedAttempts));
    failedAttempts += 1;
  }

  /** A connection can die without a "close" event. Then only the silence shows it. */
  function restartSilenceTimer(): void {
    clearTimeout(silenceTimer);
    silenceTimer = setTimeout(() => {
      disconnect();
      connectAgain();
    }, maxSilenceMs);
  }

  /** Also stops listening, because closing a dead connection can take a while. */
  function disconnect(): void {
    clearTimeout(silenceTimer);
    if (!socket) return;
    socket.onopen = socket.onmessage = socket.onclose = null;
    socket.close();
  }

  // In development, React starts, stops and starts again at once. Waiting one
  // moment means the first start never opens a connection.
  connectTimer = setTimeout(connect, 0);

  return () => {
    clearTimeout(connectTimer);
    disconnect();
  };
}

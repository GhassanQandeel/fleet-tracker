import type { AddressInfo } from "node:net";
import type { ServerMessage } from "@fleet/shared";
import { expect, onTestFinished } from "vitest";
import { WebSocket, type ClientOptions } from "ws";
import { createFleetServer, type FleetServerOptions } from "../../src/fleetServer.js";
import { MemoryDriverStore } from "../../src/store/memoryDriverStore.js";
import { tokens } from "./startBackend.js";

/** Starts a real server on a free port and stops it when the test ends. */
export async function startServer(options: Partial<FleetServerOptions> = {}) {
  const server = createFleetServer({
    store: new MemoryDriverStore(),
    ...tokens,
    ...options,
  });
  await new Promise<void>((resolve) => server.httpServer.listen(0, "127.0.0.1", resolve));
  const { port } = server.httpServer.address() as AddressInfo;
  onTestFinished(() => (server.httpServer.listening ? server.close() : undefined));

  const httpUrl = `http://127.0.0.1:${port}`;

  /** Only connects. The client still has to send its token. */
  const connect = (path: string, clientOptions?: ClientOptions) =>
    TestClient.connect(`ws://127.0.0.1:${port}${path}`, clientOptions);

  const connectWithToken = async (path: string, token: string, clientOptions?: ClientOptions) => {
    const client = await connect(path, clientOptions);
    client.send({ type: "auth", token });
    expect(await client.next()).toEqual({ type: "auth_ok" });
    return client;
  };

  return {
    server,
    httpUrl,
    connect,
    connectDriver: (clientOptions?: ClientOptions) =>
      connectWithToken("/ws/driver", tokens.driverToken, clientOptions),
    connectDashboard: () => connectWithToken("/ws/dashboard", tokens.dashboardToken),
    getDrivers: async () => {
      const response = await fetch(`${httpUrl}/drivers`, bearer(tokens.dashboardToken));
      expect(response.status).toBe(200);
      return response.json();
    },
  };
}

/** Request options that send a token to the REST API. */
export function bearer(token: string) {
  return { headers: { Authorization: `Bearer ${token}` } };
}

/** A WebSocket client that lets a test read messages one at a time, in order. */
export class TestClient {
  private readonly received: ServerMessage[] = [];
  private readonly waiting: ((message: ServerMessage) => void)[] = [];
  /** Resolves with the close code. */
  readonly closed: Promise<number>;

  private constructor(readonly socket: WebSocket) {
    socket.on("message", (data) => {
      const message = JSON.parse(data.toString()) as ServerMessage;
      const waiter = this.waiting.shift();
      if (waiter) waiter(message);
      else this.received.push(message);
    });
    this.closed = new Promise((resolve) => socket.on("close", resolve));
  }

  static async connect(url: string, options?: ClientOptions): Promise<TestClient> {
    const client = new TestClient(new WebSocket(url, options));
    await new Promise<void>((resolve, reject) => {
      client.socket.once("open", resolve);
      client.socket.once("error", reject);
    });
    client.socket.on("error", () => {});
    return client;
  }

  next(): Promise<ServerMessage> {
    const message = this.received.shift();
    if (message) return Promise.resolve(message);
    return new Promise((resolve) => this.waiting.push(resolve));
  }

  send(message: unknown): void {
    this.socket.send(JSON.stringify(message));
  }
}

export function location(driverId: string, changes: object = {}) {
  return { driverId, lat: 31.95, lng: 35.91, timestamp: Date.now(), ...changes };
}

import { parseJson, serverMessageSchema, type LocationMessage } from "@fleet/shared";
import { WebSocket } from "ws";
import { randomBetween } from "./random.js";
import { reconnectDelay } from "./reconnectDelay.js";
import type { Vehicle } from "./vehicle.js";

const AUTH_FAILED_CODE = 4001;
const CONNECT_TIMEOUT_MS = 5_000;

export interface DriverClientOptions {
  driverId: string;
  url: string;
  token: string;
  vehicle: Vehicle;
  onAuthFailed: () => void;
  /** Time until the next location. Tests use a shorter one. */
  nextSendDelay?: () => number;
}

/** One driver's phone: reports the vehicle's location and stays connected. */
export class DriverClient {
  private socket?: WebSocket;
  private ready = false;
  private hasSignal = true;
  private stopped = false;
  private failedAttempts = 0;
  private sendTimer?: NodeJS.Timeout;
  private reconnectTimer?: NodeJS.Timeout;
  private signalTimer?: NodeJS.Timeout;

  constructor(private readonly options: DriverClientOptions) {}

  start(): void {
    this.connect();
    this.scheduleNextLocation();
  }

  stop(): void {
    this.stopped = true;
    clearTimeout(this.sendTimer);
    clearTimeout(this.reconnectTimer);
    clearTimeout(this.signalTimer);
    this.socket?.close();
  }

  /** Stops sending for a while, as in a tunnel. The vehicle keeps moving. */
  loseSignal(durationMs: number): void {
    this.log(`lost signal for ${Math.round(durationMs / 1000)}s`);
    this.hasSignal = false;
    clearTimeout(this.signalTimer);
    this.signalTimer = setTimeout(() => {
      this.log("signal is back");
      this.hasSignal = true;
      this.sendLocation();
    }, durationMs);
  }

  private connect(): void {
    const socket = new WebSocket(this.options.url, { handshakeTimeout: CONNECT_TIMEOUT_MS });
    this.socket = socket;

    socket.on("open", () => {
      socket.send(JSON.stringify({ type: "auth", token: this.options.token }));
    });
    socket.on("message", (data) => this.handleMessage(data.toString()));
    socket.on("close", (code) => this.handleClose(code));
    // "close" always follows "error", so reconnecting is handled there.
    socket.on("error", () => {});
  }

  private handleMessage(text: string): void {
    const { data: message } = serverMessageSchema.safeParse(parseJson(text));
    if (message?.type === "auth_ok") {
      this.log("connected");
      this.ready = true;
      this.failedAttempts = 0;
      this.sendLocation();
    } else if (message?.type === "error") {
      this.log(`server refused a message: ${message.message}`);
    }
  }

  private handleClose(code: number): void {
    this.ready = false;
    if (this.stopped) return;
    if (code === AUTH_FAILED_CODE) {
      this.options.onAuthFailed();
      return;
    }

    const delay = reconnectDelay(this.failedAttempts);
    this.failedAttempts += 1;
    this.log(`not connected, trying again in ${(delay / 1000).toFixed(1)}s`);
    this.reconnectTimer = setTimeout(() => this.connect(), delay);
  }

  /** The vehicle moves even when offline, so the next location is always current. */
  private scheduleNextLocation(): void {
    const { vehicle, nextSendDelay = () => randomBetween(2_000, 3_000) } = this.options;
    const delay = nextSendDelay();
    this.sendTimer = setTimeout(() => {
      vehicle.advance(delay / 1000);
      this.sendLocation();
      this.scheduleNextLocation();
    }, delay);
  }

  private sendLocation(): void {
    if (!this.ready || !this.hasSignal) return;
    const location: LocationMessage = {
      driverId: this.options.driverId,
      ...this.options.vehicle.readGps(),
      timestamp: Date.now(),
    };
    this.socket?.send(JSON.stringify(location));
  }

  private log(text: string): void {
    console.log(`${this.options.driverId}: ${text}`);
  }
}

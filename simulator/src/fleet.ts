import { randomBetween } from "@fleet/shared";
import type { Config } from "./config.js";
import { DriverClient } from "./driverClient.js";
import { RoutePath } from "./routePath.js";
import routes from "./routes.json" with { type: "json" };
import { Vehicle } from "./vehicle.js";

const START_GAP_MS = 300;
const SIGNAL_LOSS_MS = 15_000;
const paths = routes.map((route) => new RoutePath(route.points));

/** Runs all the drivers and, now and then, takes the signal from one of them. */
export class Fleet {
  private readonly drivers: DriverClient[];
  private startTimers: NodeJS.Timeout[] = [];
  private signalLossTimer?: NodeJS.Timeout;

  constructor({ driverCount, url, token }: Config, onAuthFailed: () => void) {
    this.drivers = Array.from({ length: driverCount }, (_, index) => {
      // With more drivers than routes, drivers share a route from different places.
      const path = paths[index % paths.length]!;
      const vehicle = new Vehicle(path, randomBetween(0, path.length));
      return new DriverClient({ driverId: `driver-${index + 1}`, url, token, vehicle, onAuthFailed });
    });
  }

  /** Starts the drivers one after another, not all at once. */
  start(): void {
    this.startTimers = this.drivers.map((driver, index) =>
      setTimeout(() => driver.start(), index * START_GAP_MS),
    );
    this.scheduleSignalLoss();
  }

  stop(): void {
    this.startTimers.forEach((timer) => clearTimeout(timer));
    clearTimeout(this.signalLossTimer);
    this.drivers.forEach((driver) => driver.stop());
  }

  private scheduleSignalLoss(): void {
    this.signalLossTimer = setTimeout(() => {
      const index = Math.floor(randomBetween(0, this.drivers.length));
      this.drivers[index]?.loseSignal(SIGNAL_LOSS_MS);
      this.scheduleSignalLoss();
    }, randomBetween(30_000, 60_000));
  }
}

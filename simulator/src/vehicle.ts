import { randomBetween, type Random } from "@fleet/shared";
import { offsetPoint, type Point } from "./geo.js";
import type { RoutePath } from "./routePath.js";

const kmh = (value: number) => value / 3.6;

// Speeds are in meters per second
const MIN_SPEED = kmh(20);
const MAX_SPEED = kmh(50);
const MAX_SPEED_CHANGE = kmh(8);

const AVERAGE_SECONDS_BETWEEN_STOPS = 90;
const MIN_STOP_SECONDS = 10;
const MAX_STOP_SECONDS = 30;

const GPS_ERROR_METERS = 4;

/** Drives around a route like a car in a city. It knows nothing about networks. */
export class Vehicle {
  private speed: number;
  private stopSecondsLeft = 0;

  constructor(
    private readonly route: RoutePath,
    private metersDriven: number,
    private readonly random: Random = Math.random,
  ) {
    this.speed = randomBetween(MIN_SPEED, MAX_SPEED, random);
  }

  /** Moves the vehicle forward in time. */
  advance(seconds: number): void {
    const drivingSeconds = Math.max(0, seconds - this.stopSecondsLeft);
    this.stopSecondsLeft = Math.max(0, this.stopSecondsLeft - seconds);
    if (drivingSeconds === 0) return;

    this.metersDriven += this.speed * drivingSeconds;
    this.changeSpeed();
    if (this.random() < drivingSeconds / AVERAGE_SECONDS_BETWEEN_STOPS) {
      this.stopSecondsLeft = randomBetween(MIN_STOP_SECONDS, MAX_STOP_SECONDS, this.random);
    }
  }

  /** The exact position on the street. */
  get position(): Point {
    return this.route.pointAt(this.metersDriven);
  }

  /** The position as a phone would report it: off by a few meters. */
  readGps(): Point {
    const error = () => randomBetween(-GPS_ERROR_METERS, GPS_ERROR_METERS, this.random);
    const { lat, lng } = offsetPoint(this.position, error(), error());
    return { lat: roundCoordinate(lat), lng: roundCoordinate(lng) };
  }

  private changeSpeed(): void {
    const change = randomBetween(-MAX_SPEED_CHANGE, MAX_SPEED_CHANGE, this.random);
    this.speed = Math.min(MAX_SPEED, Math.max(MIN_SPEED, this.speed + change));
  }
}

/** Six decimals is about 10 cm, finer than GPS can measure. */
function roundCoordinate(value: number): number {
  return Number(value.toFixed(6));
}

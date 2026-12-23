import type { DriverState, Point } from "@fleet/shared";

/** Everything the backend remembers about one driver. */
export interface DriverRecord {
  driver: DriverState;
  /** Where the driver has been, oldest point first. */
  trail: Point[];
}

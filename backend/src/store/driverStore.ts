import type { DriverState, DriverTrail } from "@fleet/shared";

// Methods are async so a Redis version can replace the in-memory one.
export interface DriverStore {
  /**
   * Saves the state and adds it to the driver's trail, but only if its timestamp
   * is newer than the stored one. Returns whether it was saved. The check and the
   * save must be one atomic step, so two updates arriving together cannot
   * overwrite newer data.
   */
  saveIfNewer(state: DriverState): Promise<boolean>;

  getAll(): Promise<DriverState[]>;

  getTrails(): Promise<DriverTrail[]>;

  /** Saves what is left. Call it once, after the last update. */
  close(): Promise<void>;
}

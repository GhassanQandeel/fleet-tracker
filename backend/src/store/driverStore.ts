import type { DriverState } from "@fleet/shared";

// Methods are async so a Redis version can replace the in-memory one.
export interface DriverStore {
  /**
   * Saves the state only if its timestamp is newer than the stored one, and
   * returns whether it was saved. The check and the save must be one atomic
   * step, so two updates arriving together cannot overwrite newer data.
   */
  saveIfNewer(state: DriverState): Promise<boolean>;

  getAll(): Promise<DriverState[]>;
}

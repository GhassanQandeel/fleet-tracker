import { addToTrail, type DriverState, type DriverTrail } from "@fleet/shared";
import type { DriverRecord } from "./driverRecord.js";
import type { DriverStore } from "./driverStore.js";

export class MemoryDriverStore implements DriverStore {
  private readonly records: Map<string, DriverRecord>;

  /** Starts empty, or with drivers that were saved before a restart. */
  constructor(saved: DriverRecord[] = []) {
    this.records = new Map(saved.map((record) => [record.driver.driverId, record]));
  }

  // There is no await between the check and the save, so this is atomic.
  async saveIfNewer(driver: DriverState): Promise<boolean> {
    const current = this.records.get(driver.driverId);
    if (current && driver.timestamp <= current.driver.timestamp) {
      return false;
    }
    const trail = addToTrail(current?.trail ?? [], driver);
    this.records.set(driver.driverId, { driver, trail });
    return true;
  }

  async getAll(): Promise<DriverState[]> {
    return [...this.records.values()].map(({ driver }) => driver);
  }

  async getTrails(): Promise<DriverTrail[]> {
    return [...this.records.values()].map(({ driver, trail }) => ({
      driverId: driver.driverId,
      points: trail,
    }));
  }

  getRecord(driverId: string): DriverRecord | undefined {
    return this.records.get(driverId);
  }

  async close(): Promise<void> {}
}

import type { DriverState } from "@fleet/shared";
import type { DriverStore } from "./driverStore.js";

export class MemoryDriverStore implements DriverStore {
  private readonly drivers = new Map<string, DriverState>();

  // There is no await between the check and the save, so this is atomic.
  async saveIfNewer(state: DriverState): Promise<boolean> {
    const current = this.drivers.get(state.driverId);
    if (current && state.timestamp <= current.timestamp) {
      return false;
    }
    this.drivers.set(state.driverId, state);
    return true;
  }

  async getAll(): Promise<DriverState[]> {
    return [...this.drivers.values()];
  }
}

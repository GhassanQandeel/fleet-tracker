import { addToTrail, type DriverState, type DriverTrail, type Point } from "@fleet/shared";
import type { DriverStore } from "./driverStore.js";

export class MemoryDriverStore implements DriverStore {
  private readonly drivers = new Map<string, DriverState>();
  private readonly trails = new Map<string, Point[]>();

  // There is no await between the check and the save, so this is atomic.
  async saveIfNewer(state: DriverState): Promise<boolean> {
    const { driverId } = state;
    const current = this.drivers.get(driverId);
    if (current && state.timestamp <= current.timestamp) {
      return false;
    }
    this.drivers.set(driverId, state);
    this.trails.set(driverId, addToTrail(this.trails.get(driverId) ?? [], state));
    return true;
  }

  async getAll(): Promise<DriverState[]> {
    return [...this.drivers.values()];
  }

  async getTrails(): Promise<DriverTrail[]> {
    return [...this.trails].map(([driverId, points]) => ({ driverId, points }));
  }
}

import type { DriverState } from "@fleet/shared";

export const OFFLINE_AFTER_MS = 10_000;

export type StatusFilter = "all" | "online" | "offline";

export function isOffline(driver: DriverState, serverNow: number): boolean {
  return serverNow - driver.lastSeenAt > OFFLINE_AFTER_MS;
}

export function filterByStatus(
  drivers: DriverState[],
  filter: StatusFilter,
  serverNow: number,
): DriverState[] {
  if (filter === "all") return drivers;
  return drivers.filter((driver) => isOffline(driver, serverNow) === (filter === "offline"));
}

export function formatLastSeen(driver: DriverState, serverNow: number): string {
  const seconds = Math.max(0, Math.floor((serverNow - driver.lastSeenAt) / 1000));
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  return `${Math.floor(minutes / 60)} h ago`;
}

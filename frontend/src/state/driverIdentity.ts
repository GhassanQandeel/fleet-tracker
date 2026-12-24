import type { DriverState } from "@fleet/shared";

/** Readable with dark text, and different from the gray used for offline. */
const DRIVER_COLORS = [
  "#0ab9e7",
  "#ffb020",
  "#3dd68c",
  "#ff8a75",
  "#b79bff",
  "#f78fc4",
  "#c3dc4a",
  "#84adff",
];

/** Always the same color for the same driver, also after a page refresh. */
export function driverColor(driverId: string): string {
  const sum = [...driverId].reduce((total, letter) => total + letter.charCodeAt(0), 0);
  return DRIVER_COLORS[sum % DRIVER_COLORS.length]!;
}

/** A short label for the marker: "driver-12" gives "12", "Ahmad" gives "AH". */
export function driverLabel(driverId: string): string {
  const number = driverId.match(/\d{1,3}$/)?.[0];
  if (number) return number;
  // [...text] does not cut an emoji in half, as text.slice would.
  return [...driverId.trim()].slice(0, 2).join("").toUpperCase();
}

const byName = new Intl.Collator("en", { numeric: true });

/** Sorts "driver-2" before "driver-10", so rows keep their place. */
export function sortDrivers(drivers: Iterable<DriverState>): DriverState[] {
  return [...drivers].sort((a, b) => byName.compare(a.driverId, b.driverId));
}

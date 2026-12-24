import { MAX_SILENCE_MS, type DriverState } from "@fleet/shared";
import { describe, expect, it } from "vitest";
import { filterByStatus, formatLastSeen, isOffline } from "../src/state/driverStatus";

const NOW = 1_800_000_000_000;

function seenAgo(milliseconds: number, driverId = "driver-1"): DriverState {
  return { driverId, lat: 31.9, lng: 35.2, timestamp: NOW, lastSeenAt: NOW - milliseconds };
}

describe("isOffline", () => {
  it("is offline only after more than 10 seconds", () => {
    expect(isOffline(seenAgo(0), NOW)).toBe(false);
    expect(isOffline(seenAgo(10_000), NOW)).toBe(false);
    expect(isOffline(seenAgo(10_001), NOW)).toBe(true);
  });

  it("leaves time to notice a dead connection first", () => {
    const longestSendDelay = 3_000;
    expect(isOffline(seenAgo(longestSendDelay + MAX_SILENCE_MS), NOW)).toBe(false);
  });
});

describe("filterByStatus", () => {
  const online = seenAgo(1_000, "online");
  const offline = seenAgo(20_000, "offline");

  it.each([
    ["all" as const, [online, offline]],
    ["online" as const, [online]],
    ["offline" as const, [offline]],
  ])("shows %s", (filter, expected) => {
    expect(filterByStatus([online, offline], filter, NOW)).toEqual(expected);
  });
});

describe("formatLastSeen", () => {
  it.each([
    [0, "0s ago"],
    [59_999, "59s ago"],
    [60_000, "1 min ago"],
    [3_599_000, "59 min ago"],
    [7_200_000, "2 h ago"],
    // An update can arrive just after the last clock tick
    [-500, "0s ago"],
  ])("formats %i ms", (milliseconds, expected) => {
    expect(formatLastSeen(seenAgo(milliseconds), NOW)).toBe(expected);
  });
});

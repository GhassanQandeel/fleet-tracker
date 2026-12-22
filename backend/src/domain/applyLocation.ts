import { locationMessageSchema, type DriverState } from "@fleet/shared";
import type { DriverStore } from "../store/driverStore.js";

export const MAX_FUTURE_MS = 60_000;

export type ApplyResult =
  | { status: "accepted"; driver: DriverState }
  | { status: "ignored" }
  | { status: "invalid"; reason: string };

/**
 * Applies the contract rules to one location message.
 * `now` is passed in so tests can control the time.
 */
export async function applyLocation(
  store: DriverStore,
  message: unknown,
  now: number,
): Promise<ApplyResult> {
  const parsed = locationMessageSchema.safeParse(message);
  if (!parsed.success) {
    const reason = parsed.error.issues
      .map((issue) => [issue.path.join("."), issue.message].filter(Boolean).join(": "))
      .join("; ");
    return { status: "invalid", reason };
  }

  const { driverId, lat, lng, timestamp } = parsed.data;
  if (timestamp > now + MAX_FUTURE_MS) {
    return { status: "invalid", reason: "timestamp: too far in the future" };
  }

  const driver: DriverState = { driverId, lat, lng, timestamp, lastSeenAt: now };
  const saved = await store.saveIfNewer(driver);
  return saved ? { status: "accepted", driver } : { status: "ignored" };
}

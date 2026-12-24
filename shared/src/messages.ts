// Message formats from docs/CONTRACT.md. All times are Unix milliseconds.
import { z } from "zod";

/** WebSocket close code for a wrong or missing token. Trying again would not help. */
export const AUTH_FAILED_CODE = 4001;

/** WebSocket close code when no token arrived in time. The client can try again. */
export const AUTH_TIMEOUT_CODE = 4008;

const driverIdSchema = z.string().min(1).max(64);
const latSchema = z.number().min(-90).max(90);
const lngSchema = z.number().min(-180).max(180);

// Driver -> server
export const locationMessageSchema = z.object({
  type: z.literal("location").optional(),
  driverId: driverIdSchema,
  lat: latSchema,
  lng: lngSchema,
  timestamp: z.number(),
});

// Any client -> server
export const authMessageSchema = z.object({
  type: z.literal("auth"),
  token: z.string(),
});

export const driverStateSchema = z.object({
  driverId: driverIdSchema,
  lat: latSchema,
  lng: lngSchema,
  timestamp: z.number(),
  lastSeenAt: z.number(),
});

export const pointSchema = z.object({ lat: latSchema, lng: lngSchema });

/** Where a driver has been, oldest point first. */
export const driverTrailSchema = z.object({
  driverId: driverIdSchema,
  points: z.array(pointSchema),
});

// Server -> client
export const authOkMessageSchema = z.object({ type: z.literal("auth_ok") });

export const snapshotMessageSchema = z.object({
  type: z.literal("snapshot"),
  serverTime: z.number(),
  drivers: z.array(driverStateSchema),
  trails: z.array(driverTrailSchema),
});

export const driverUpdateMessageSchema = z.object({
  type: z.literal("driver_update"),
  serverTime: z.number(),
  driver: driverStateSchema,
});

export const errorMessageSchema = z.object({
  type: z.literal("error"),
  code: z.enum(["INVALID_JSON", "INVALID_MESSAGE"]),
  message: z.string(),
});

export const serverMessageSchema = z.discriminatedUnion("type", [
  authOkMessageSchema,
  snapshotMessageSchema,
  driverUpdateMessageSchema,
  errorMessageSchema,
]);

export type LocationMessage = z.infer<typeof locationMessageSchema>;
export type AuthMessage = z.infer<typeof authMessageSchema>;
export type DriverState = z.infer<typeof driverStateSchema>;
export type DriverTrail = z.infer<typeof driverTrailSchema>;
export type ServerMessage = z.infer<typeof serverMessageSchema>;

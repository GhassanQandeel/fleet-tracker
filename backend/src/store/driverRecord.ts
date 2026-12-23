import { driverStateSchema, pointSchema } from "@fleet/shared";
import { z } from "zod";

/** Everything the backend remembers about one driver. */
export const driverRecordSchema = z.object({
  driver: driverStateSchema,
  /** Where the driver has been, oldest point first. */
  trail: z.array(pointSchema),
});

export type DriverRecord = z.infer<typeof driverRecordSchema>;

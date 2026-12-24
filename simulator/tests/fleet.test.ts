import { beforeEach, expect, it, onTestFinished, vi } from "vitest";
import { Fleet } from "../src/fleet.js";
import { startBackend, tokens } from "../../backend/tests/helpers/startBackend.js";

beforeEach(() => {
  vi.spyOn(console, "log").mockImplementation(() => {});
});

it("runs as many drivers as requested, even more than there are routes", async () => {
  const backend = await startBackend();
  const config = { url: backend.driverUrl, driverCount: 8, token: tokens.driverToken };
  const fleet = new Fleet(config, () => {});
  onTestFinished(() => fleet.stop());
  fleet.start();

  await vi.waitFor(async () => {
    const ids = (await backend.getDrivers()).map((driver) => driver.driverId).sort();
    expect(ids).toEqual([1, 2, 3, 4, 5, 6, 7, 8].map((number) => `driver-${number}`));
  }, 4_500);
});

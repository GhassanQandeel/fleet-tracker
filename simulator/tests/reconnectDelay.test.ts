import { describe, expect, it } from "vitest";
import { reconnectDelay } from "../src/reconnectDelay.js";

describe("reconnectDelay", () => {
  it("waits 1, 2, 4, 8 and then always 10 seconds", () => {
    const delays = [0, 1, 2, 3, 4, 5, 50].map((attempt) => reconnectDelay(attempt, () => 0.5));
    expect(delays).toEqual([1_000, 2_000, 4_000, 8_000, 10_000, 10_000, 10_000]);
  });

  it("changes each wait by up to 20%", () => {
    expect(reconnectDelay(0, () => 0)).toBeCloseTo(800);
    expect(reconnectDelay(0, () => 1)).toBeCloseTo(1_200);
  });
});

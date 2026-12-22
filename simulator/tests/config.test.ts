import { describe, expect, it } from "vitest";
import { loadConfig } from "../src/config.js";

describe("loadConfig", () => {
  it("starts 5 drivers against the local backend by default", () => {
    expect(loadConfig({ DRIVER_COUNT: "" })).toEqual({
      url: "ws://localhost:3000/ws/driver",
      driverCount: 5,
      token: "",
    });
  });

  it("reads values from the environment", () => {
    const env = { BACKEND_WS_URL: "ws://backend:3000/ws/driver", DRIVER_COUNT: "12", DRIVER_TOKEN: "a" };
    expect(loadConfig(env)).toEqual({
      url: "ws://backend:3000/ws/driver",
      driverCount: 12,
      token: "a",
    });
  });

  it.each(["0", "-1", "2.5", "101", "many"])("rejects DRIVER_COUNT=%s", (DRIVER_COUNT) => {
    expect(() => loadConfig({ DRIVER_COUNT })).toThrow("DRIVER_COUNT");
  });

  it.each(["http://backend", "backend:3000", "ws://"])("rejects BACKEND_WS_URL=%s", (url) => {
    expect(() => loadConfig({ BACKEND_WS_URL: url })).toThrow("BACKEND_WS_URL");
  });
});

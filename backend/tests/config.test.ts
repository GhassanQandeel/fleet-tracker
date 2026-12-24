import { DEFAULT_DASHBOARD_TOKEN, DEFAULT_DRIVER_TOKEN } from "@fleet/shared";
import { describe, expect, it } from "vitest";
import { loadConfig } from "../src/config.js";

describe("loadConfig", () => {
  it.each([[{}], [{ PORT: "", DRIVER_TOKEN: "", DASHBOARD_TOKEN: "", REDIS_URL: "" }]])(
    "uses port 3000, the default tokens and no Redis for %o",
    (env) => {
      expect(loadConfig(env)).toEqual({
        port: 3000,
        driverToken: DEFAULT_DRIVER_TOKEN,
        dashboardToken: DEFAULT_DASHBOARD_TOKEN,
        redisUrl: "",
      });
    },
  );

  it("reads values from the environment", () => {
    const env = {
      PORT: "8080",
      DRIVER_TOKEN: "a",
      DASHBOARD_TOKEN: "b",
      REDIS_URL: "redis://redis:6379",
    };
    expect(loadConfig(env)).toEqual({
      port: 8080,
      driverToken: "a",
      dashboardToken: "b",
      redisUrl: "redis://redis:6379",
    });
  });

  it.each(["abc", "-1", "70000", "80.5"])("rejects PORT=%s", (PORT) => {
    expect(() => loadConfig({ PORT })).toThrow("PORT");
  });

  it("rejects a wrong REDIS_URL without showing it, because it can contain a password", () => {
    const load = () => loadConfig({ REDIS_URL: "http://user:secret@redis" });
    expect(load).toThrow("REDIS_URL");
    expect(load).not.toThrow("secret");
  });
});
